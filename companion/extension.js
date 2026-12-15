const v = require("vscode");
exports.activate = context => {
  context.subscriptions.push(v.commands.registerCommand("copylinker.preview", async () => {
    const editor = v.window.activeTextEditor;
    if (!editor || editor.selections.length !== 1)
      return v.window.showWarningMessage("Open a text editor with a single cursor.");
    const version = editor.document.version, selection = editor.selection;
    const text = await v.env.clipboard.readText();
    if (!text) return v.window.showInformationMessage("Clipboard is empty.");
    const answer = await v.window.showInformationMessage("Insert clipboard into "+editor.document.fileName+"?",
      {modal:true,detail:text.slice(0,500)+(text.length>500?"… (preview truncated)":"")},"Insert");
    if (answer !== "Insert") return;
    if (editor !== v.window.activeTextEditor || version !== editor.document.version ||
        editor.selections.length!==1 || !selection.isEqual(editor.selection))
      return v.window.showWarningMessage("Editor changed. Run the command again.");
    if (!(await editor.edit(edit=>edit.replace(selection,text))))
      v.window.showErrorMessage("Could not insert text.");
  }));
};
