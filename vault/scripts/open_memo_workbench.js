module.exports = async (params) => {
  const app = params?.app || globalThis.app || (typeof window !== "undefined" ? window.app : null);
  const targetPath = "00_Inbox_收集箱/个人随记/00_随心记工作台.md";
  const file = app?.vault?.getAbstractFileByPath(targetPath);
  if (!file) {
    if (typeof Notice === "function") {
      new Notice("未找到随心记工作台：" + targetPath);
    }
    return;
  }
  const leaf = app.workspace.getLeaf(false);
  await leaf.openFile(file);
};
