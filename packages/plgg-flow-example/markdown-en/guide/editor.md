# Editor

Write a diagram and keep it in your browser. Edit the DSL in the panel and the diagram follows; move a box on the diagram and the DSL follows. The syntax is in [DSL syntax](./dsl.md).

```plgg-flow editor
node Write at -290 0 width 170 height 56 label "Write the DSL"
node Draw at 0 0 width 170 height 56 label "Check the diagram"
node Keep at 290 0 width 170 height 56 label "Keep it in the browser"
Write -> Draw
Draw -> Keep "saved as you go"
```

- Every edit is saved to this browser's localStorage, so you can close the page and pick up where you left off.
- Add diagrams with New diagram and switch between them with Diagram. Rename one in Name.
- Download source saves the open diagram's DSL as a `.flow` file. Paste it into a `plgg-flow` fence in Markdown to put it on your own page.
- Diagrams stay in this browser only. They are not shared with other browsers or devices, and clearing site data removes them; download the source of anything you want to keep.
