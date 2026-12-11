# Try RBel

RBel brings an explanation and the code it describes together in one document. Change the expression below, then run it to see the result.

```rbel code
(def square (x) (* x x))
```

The example can use definitions from this page.

```rbel example runnable
(square 7)
=>
49
```

```rbel code id=site-render
(def site/render (content)
  (apply append
    (list "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>Try RBel</title></head><body><main>"
          content
          "</main></body></html>")))
```
