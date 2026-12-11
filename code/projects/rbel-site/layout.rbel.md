# Site layout

The shared site layout surrounds each RBel page with the same identity and navigation used throughout randallb.com. The page title and article content come from the document being rendered.

```rbel string bind=site/head
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>
```

```rbel string bind=site/header
</title>
```

```rbel string bind=site/body-start
<link rel="stylesheet" href="/_rbel/layout.css"><link rel="stylesheet" href="/assets/theme.css"></head><body><a class="site-skip" href="#main">Skip to content</a><div class="site-wrap"><header class="site-header"><div class="site-identity"><a class="site-brand" href="/">randallb.com</a><span class="site-author">Randall Bennett</span></div><nav class="site-nav" aria-label="Main navigation"><a href="/writing"
```

```rbel string bind=site/nav-middle
>Writing</a><a href="/projects"
```

```rbel string bind=site/body-rest
>Projects</a><a href="/courses/aaio">Course</a></nav></header><main id="main" class="site-main">
```

```rbel string bind=site/footer
</main><footer class="site-footer">
```

```rbel string bind=site/footer-end
</footer></div></body></html>
```

```rbel code
(def site/layout (content)
  (apply append (list site/head site/page-title site/title-suffix site/header site/page-head site/body-start site/nav-writing site/nav-middle site/nav-project site/body-rest content site/footer site/footer-content site/footer-end)))
```
