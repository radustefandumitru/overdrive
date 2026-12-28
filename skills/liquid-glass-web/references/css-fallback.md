# CSS fallback for a glass surface

Use this on a normal semantic control when a renderer is not appropriate. Keep the project's focus treatment and tune the colors to its palette. Start opaque; enable blur only where supported.

```css
.glass {
  color: #fff;
  background: #171717;
  border: 1px solid rgb(255 255 255 / 35%);
  border-radius: 1rem;
  box-shadow: inset 0 1px rgb(255 255 255 / 20%);
}

@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass {
    background: rgb(16 16 16 / 76%);
    -webkit-backdrop-filter: blur(16px) saturate(150%);
    backdrop-filter: blur(16px) saturate(150%);
  }
}

.glass[data-opaque] {
  background: #171717;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .glass {
    color: CanvasText;
    background: Canvas;
    border-color: currentColor;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: none;
  }
}
```

Use `data-opaque` for an application preference or a constrained device. This provides frost, not refraction. Verify legibility over the actual page.
