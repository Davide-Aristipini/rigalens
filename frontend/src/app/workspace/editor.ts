import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { Icon } from '../icon';
import { Studio } from '../studio';
import { CopyCodeComponent } from './copy-code';
import { codeLimit } from '../types';

// Only color the bundled examples. User input stays in a native text area.
function colorSample(source: string): { text: string; kind: string }[] {
  const tokens: { text: string; kind: string }[] = [];
  const pattern = /\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|\b(?:as|async|await|break|case|catch|class|const|continue|def|default|else|except|export|false|False|finally|for|from|func|function|if|import|in|interface|let|new|None|null|of|pass|private|public|raise|return|static|switch|throw|true|True|try|type|undefined|var|while|with|yield)\b|\b\d+(?:\.\d+)?\b/g;
  let cursor = 0;
  for (const match of source.matchAll(pattern)) {
    if (match.index > cursor) tokens.push({ text: source.slice(cursor, match.index), kind: '' });
    const text = match[0];
    const kind = /^[#/]/.test(text) ? 'comment'
      : /^["'`]/.test(text) ? 'literal'
      : /^\d/.test(text) ? 'number' : 'keyword';
    tokens.push({ text, kind });
    cursor = match.index + text.length;
  }
  if (cursor < source.length) tokens.push({ text: source.slice(cursor), kind: '' });
  return tokens;
}

@Component({
  selector: 'cs-editor',
  standalone: true,
  imports: [Icon, CopyCodeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './editor.html',
  styleUrl: './editor.css',
})
export class EditorComponent {
  readonly s = inject(Studio);
  readonly run = output<void>();
  readonly demo = computed(() => this.s.mode() === 'demo');
  readonly limit = computed(() => codeLimit(this.s.mode()));
  readonly shiftX = signal(0);
  readonly shiftY = signal(0);
  readonly rows = computed(() => {
    const count = this.s.code().split(/\r\n?|\n/).length;
    return Array.from({ length: count }, (_, n) => n + 1).join('\n');
  });
  readonly tokens = computed(() => this.demo() ? colorSample(this.s.code().replace(/\r\n?/g, '\n')) : []);
  readonly count = computed(() => {
    const format = new Intl.NumberFormat(this.s.locale());
    return `${format.format(this.s.code().length)} / ${format.format(this.limit())}`;
  });

  scroll(editor: HTMLTextAreaElement): void {
    this.shiftX.set(-editor.scrollLeft);
    this.shiftY.set(-editor.scrollTop);
  }

  shortcut(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing && !event.repeat) {
      event.preventDefault();
      this.run.emit();
    }
  }
}
