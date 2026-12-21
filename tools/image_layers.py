"""Read docker image save archives without extracting any member paths."""

import gzip
import hashlib
import io
import json
import tarfile
import tempfile
from pathlib import Path

from privacy import Blocked, CHUNK, MAX_BYTES, MAX_ENTRIES, check_path

APP_PREFIXES = ("app/", "srv/", "opt/app/", "usr/share/nginx/html/")
MAX_METADATA = 16 * 1024**2


def end_of_tar(archive):
    # tarfile can interpret invalid headers after a valid member as EOF.
    raw = archive.fileobj
    raw.seek(archive.offset)
    remaining = 0
    while block := raw.read(CHUNK):
        if block.strip(b"\0"):
            raise Blocked("Invalid trailing archive data.")
        remaining += len(block)
    if remaining < 1024 or remaining % 512:
        raise Blocked("Truncated archive.")


def entries(archive, scanner, *, layer=False):
    for number, item in enumerate(archive, 1):
        if number > MAX_ENTRIES or item.size < 0 or item.issparse():
            raise Blocked("Unsupported archive member.")
        name = item.name.removeprefix("./")
        if item.isdir() and name == "." and not item.size:
            continue
        system = not name.startswith(APP_PREFIXES)
        check_path(name, system=system)
        # Links are common in Linux base layers. Only inspect their metadata:
        # never follow links or ask tarfile to resolve a target.
        metadata = "\n".join([name, item.linkname, item.uname, item.gname, *item.pax_headers.values()])
        if len(metadata) > CHUNK:
            raise Blocked("Oversized member metadata.")
        scanner.text(metadata.encode("utf-8", "surrogateescape"), system=system)
        if item.isdir() or (layer and (item.issym() or item.islnk())):
            if item.size:
                raise Blocked("Unexpected data on archive link or directory.")
            continue
        if not item.isfile():
            raise Blocked("Unsupported special file in archive.")
        yield name, item, system
    end_of_tar(archive)


def scan_layer(blob, scanner, budget, expected):
    """Bound decompression and verify the uncompressed layer against its DiffID."""
    digest = hashlib.sha256()
    with tempfile.TemporaryFile(dir=scanner.work) as raw:
        stream = gzip.GzipFile(fileobj=blob) if blob.peek(2).startswith(b"\x1f\x8b") else blob
        with stream:
            while block := stream.read(CHUNK):
                budget -= len(block)
                if budget < 0:
                    raise Blocked("Image exceeds the uncompressed scan budget.")
                digest.update(block)
                raw.write(block)
        if expected and "sha256:" + digest.hexdigest() != expected:
            raise Blocked("Layer does not match image configuration.")
        raw.seek(0)
        with tarfile.open(fileobj=raw, mode="r:", stream=True) as layer:
            for _, item, system in entries(layer, scanner, layer=True):
                with layer.extractfile(item) as source:
                    scanner.stream(source, item.size, system=system)
    return budget


def metadata(archive, member, scanner):
    if not 0 < member.size <= MAX_METADATA:
        raise Blocked("Invalid image metadata size.")
    with archive.extractfile(member) as source:
        data = source.read()
    parsed = json.loads(data)
    # Include config, environment, commands, labels and build attestations.
    scanner.stream(io.BytesIO(data), len(data))
    return parsed


def scan_archive(path: Path, scanner):
    if path.stat().st_size > MAX_BYTES:
        raise Blocked("Image archive exceeds the scan budget.")
    with tarfile.open(path, "r:") as archive:
        members = {}
        for name, item, _ in entries(archive, scanner):
            if name in members:
                raise Blocked("Duplicate image member.")
            members[name] = item
        manifest = metadata(archive, members.pop("manifest.json"), scanner)
        if not isinstance(manifest, list) or not manifest:
            raise Blocked("Missing Docker manifest entries.")
        layers = {}
        configs = set()
        for image in manifest:
            config = image["Config"]
            names = image["Layers"]
            configs.add(config)
            rootfs = metadata(archive, members[config], scanner)["rootfs"]
            digests = rootfs["diff_ids"]
            if (rootfs["type"] != "layers" or not isinstance(names, list) or not names
                    or not isinstance(digests, list) or len(names) != len(digests)):
                raise Blocked("Invalid image layer list.")
            for name, digest in zip(names, digests):
                if not digest or layers.setdefault(name, digest) != digest:
                    raise Blocked("Inconsistent layer digest.")
        budget = MAX_BYTES
        for name, digest in layers.items():
            with archive.extractfile(members.pop(name)) as source:
                budget = scan_layer(source, scanner, budget, digest)
        # A mixed Docker/OCI save can include more blobs than the compatibility
        # manifest lists. Scan additional layer tars and all JSON metadata too.
        for name, member in members.items():
            if name in configs:
                continue
            with archive.extractfile(member) as source:
                header = source.peek(512)
                if header.startswith(b"\x1f\x8b") or header[257:262] == b"ustar" or name.endswith(".tar"):
                    budget = scan_layer(source, scanner, budget, None)
                else:
                    metadata(archive, member, scanner)
    return len(layers)
