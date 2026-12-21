import { Component, ElementRef, effect, inject, input } from '@angular/core';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Braces, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleCheck, CircleHelp, CodeXml, Copy, Cpu, Download, FileText, GitCompare,
  GitCompareArrows, Globe, KeyRound, Layers, Lightbulb, Lock, Moon, Play, RefreshCw, Search,
  Server, Settings, Sparkles, Square, Sun, Terminal, Trash2, TriangleAlert, createElement, type IconNode,
} from 'lucide';

const icons: Record<string, IconNode> = {
  ArrowLeft, ArrowRight, ArrowUpRight, Braces, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleCheck, CircleHelp, CodeXml, Copy, Cpu, Download, FileText, GitCompare,
  GitCompareArrows, Globe, KeyRound, Layers, Lightbulb, Lock, Moon, Play, RefreshCw, Search,
  Server, Settings, Sparkles, Square, Sun, Terminal, Trash2, TriangleAlert,
};

@Component({
  selector: 'cs-icon',
  template: '',
  host: { 'aria-hidden': 'true' },
  styles: ':host{display:inline-flex;flex:none;vertical-align:middle}',
})
export class Icon {
  readonly name = input.required<string>();
  readonly size = input(18);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    effect(() => {
      const key = this.name().replace(/(^|-)(\w)/g, (_, _dash, c: string) => c.toUpperCase());
      const svg = createElement(icons[key] ?? CircleHelp);
      svg.setAttribute('width', String(this.size()));
      svg.setAttribute('height', String(this.size()));
      svg.setAttribute('stroke-width', '1.8');
      this.el.nativeElement.replaceChildren(svg);
    });
  }
}
