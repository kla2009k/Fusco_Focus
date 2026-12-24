const paths = {
  undo: "M9 4 3 10l6 6M3 10h11q7 0 7 9",
  redo: "M15 4l6 6-6 6m6-6H10q-7 0-7 9",
  pen: "M3 21l1-5L17 3l4 4L8 20zM14 6l4 4",
  nib: "M3 21l3-12 9-3 4 4-3 9zM3 21l8-8m-1-1a1 1 0 1 0 2 2 1 1 0 1 0-2-2M15 6l3-3 4 4-3 3",
  high: "M6 14l9-11 6 5-9 11zM6 14l-3 5 6-2M3 22h16",
  erase: "M10 20l-7-7L14 2l7 7-11 11M7 9l7 7M10 20h11",
  clear: "M2 5q9 1 8 8t11 5M14 4l7 7m0-7-7 7",
  he: "M3 19h18M3 22h14M5 11l9-9 6 6-9 9zM8 8l6 6",
  select: "M3 8V3h5m8 0h5v5M3 16v5h5M10 10l11 4-5 2-2 5z",
  lasso:
    "M7 16C-2 12 2 3 13 4s12 13-1 13H9m0 0a2 2 0 1 0-4 0 2 2 0 1 0 4 0m-2 2q4 5 9 2",
  ruler: "M2 16 16 2l6 6-14 14zM6 12l3 3m1-7 2 2m2-6 3 3",
  hand: "M8 12V5q2-3 3 0v6-8q2-2 3 0v8-6q3-2 3 1v6-4q3-2 3 1v7q-2 8-11 5L3 12q1-3 5 0",
  copy: "M8 8h13v13H8zM5 16H3V3h13v2",
  paste: "M8 5H4v16h16V5h-4M8 3h8v5H8zM9 14h6m-3-3v6",
  dup: "M8 8h13v13H8zM5 16H3V3h13v2M11 14h7m-3.5-3.5v7",
  color: "M12 2C7 9 5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2M9 15l2 3",
  trash: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7",
  text: "M4 8V4h16v4M12 4v16m-4 0h8",
  image: "M3 3h18v18H3zM3 18l5-6 4 4 5-7 4 6M8 6a1 1 0 1 0 0 2 1 1 0 1 0 0-2",
  side: "M2 4h20v16H2zM9 4v16M5 8h1m-1 4h1",
  add: "M5 2h14v20H5zM9 12h6m-3-3v6",
  land: "M2 5h20v14H2zM9 12h6m-3-3v6",
  up: "M3 12h18M10 5l-7 7 7 7",
  down: "M21 12H3m11-7 7 7-7 7",
  split: "M2 4h20v16H2zM12 4v16M5 8h4m6 0h4",
  window: "M16 16l6 6M2 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0M6 10h8m-4-4v8",
  backup: "M3 4h16l2 3v14H3zM7 4v6h9V4M7 21v-7h10v7",
  versions: "M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2",
  import: "M4 14v7h16v-7M12 2v14m-5-5 5 5 5-5",
  export: "M4 14v7h16v-7M12 16V2M7 7l5-5 5 5",
  full: "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6",
};
export function icons() {
  const names =
    "undo redo pen nib high erase clear he select lasso ruler hand copy paste dup color trash text image".split(
      " ",
    );
  function set(b, k) {
    let label = b.textContent.trim();
    b.dataset.label = label;
    b.title = label;
    b.setAttribute("aria-label", label);
    b.classList.add("ico");
    b.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
      paths[k] +
      '"/></svg>';
    if (k === "import" || k === "export")
      b.append(k === "import" ? "PDF" : "ส่งออก");
  }
  document
    .querySelectorAll("#tools button")
    .forEach((b, i) => set(b, names[i]));
  for (let k of "side add land dup up down trash split window backup versions import export full".split(
    " ",
  ))
    set(document.getElementById(k), k);
  for (let [i, k] of [
    [0, "ย้อนกลับ"],
    [1, "ทำอีกครั้ง"],
  ]) {
    let b = document.querySelectorAll("#tools button")[i];
    b.title = k;
    b.setAttribute("aria-description", k);
  }
  for (let [k, v] of Object.entries({
    color: "สีหมึก",
    size: "ความหนา",
    paper: "กระดาษ",
    mark: "หน้าสำคัญ",
    minus: "ซูมออก",
    plus: "ซูมเข้า",
    fit: "พอดีหน้า",
  }))
    document.getElementById(k).setAttribute("aria-label", v);
  const help = document.getElementById("help3");
  help.onclick = () => {
    let root = document.getElementById("history");
    root.replaceChildren();
    for (let b of document.querySelectorAll(".ico")) {
      let row = document.createElement("button");
      row.append(b.querySelector("svg").cloneNode(true), b.title);
      row.onclick = () => {
        document.querySelector("dialog").close();
        b.click();
      };
      root.append(row);
    }
    document.querySelector("dialog").showModal();
  };
}
