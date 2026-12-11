# RBel style guide

Write prose and code in the order you want someone to understand them.
Introduce one idea, show the code that implements it, then use prose to
connect that piece to the next. If a reader has to scroll past an entire
implementation before learning why its parts exist, move the explanation
next to the parts it describes.

## Start with a preamble

Begin an RBel document with a short preamble that introduces what something
is, why we need it, and how we use it. Give the reader enough context to
understand its purpose and begin using it before walking through definitions.

Name the thing, explain the problem it helps solve, and describe how a person
or program uses it. Use concrete actors and actions. Let the following
sections develop the details through prose, code, and examples.

## Introduce concepts in dependency order

After the preamble, begin with the building blocks that have no dependencies
on other concepts introduced in the document. Explain and define each one
before introducing concepts that use it. Continue building on those
definitions until the reader can follow the full example.

For each concept, introduce its purpose, show its definition, and illustrate
its behavior with a small example. End with a full example that brings the
pieces together to do the work described in the preamble.

## An example

This example keeps its data close to the code that works with it.

```rbel code
(def describe (item) (list 'item item))
```

```rbel string bind=display-message
A quiet string containing <markup> & characters.
```

```rbel example
(describe 'ready)
=>
(item ready)
```
