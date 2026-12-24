(() => {
  const $ = (s) => document.querySelector(s),
    form = $("#pantry-form"),
    notice = $("#notice"),
    stock = $("#stock");
  const key = "fm-pantry-v1",
    fields = [
      "food",
      "batch",
      "made",
      "expires",
      "grams",
      "storage",
      "priority",
    ];
  let rows = [],
    unread = [],
    editing = null;
  function validDate(s) {
    return (
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s)
    );
  }
  function normalize(r) {
    for (const k of ["food", "batch", "storage"]) {
      r[k] = r[k].trim();
      if (
        !r[k] ||
        r[k].length > form.elements[k].maxLength ||
        /^[=+@-]|[\x00-\x1f]/.test(r[k])
      )
        throw Error("Use plain text for ingredients, batch IDs and storage.");
    }
    if (
      !validDate(r.made) ||
      (r.expires && (!validDate(r.expires) || r.expires < r.made))
    )
      throw Error("Check the production and expiration dates.");
    if (
      !/^\d+(\.\d{1,2})?$/.test(r.grams) ||
      +r.grams <= 0 ||
      +r.grams > 1e10 ||
      !["yes", "no"].includes(r.priority)
    )
      throw Error("Check grams and the yes/no rotation flag.");
    return r;
  }
  const identity = (r) =>
    JSON.stringify([r.food.toLowerCase(), r.batch.toLowerCase()]);
  function commit(next, msg) {
    if (new Set(next.map(identity)).size !== next.length)
      throw Error(
        "Duplicate ingredient and batch ID. Edit the existing batch.",
      );
    localStorage.setItem(key, JSON.stringify(next.concat(unread)));
    rows = next;
    form.reset();
    render();
    notice.textContent = unread.length
      ? msg +
        " " +
        (unread.length === 1
          ? "One stored batch still could not be read."
          : unread.length + " stored batches still could not be read.")
      : msg;
  }
  function button(title, action) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = title;
    b.onclick = () => {
      try {
        action();
      } catch (e) {
        notice.textContent = e.message;
      }
    };
    return b;
  }
  function render() {
    stock.replaceChildren();
    const now = new Date(),
      today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const left = (r) =>
      r.expires ? (Date.parse(r.expires) - today) / 86400000 : Infinity;
    const rank = (r) => (left(r) < 0 ? 0 : r.priority === "yes" ? 1 : 2);
    const summary = document.createElement("p");
    summary.textContent =
      rows.length +
      " batches · " +
      rows.reduce((sum, r) => sum + Number(r.grams), 0).toLocaleString() +
      " g on hand";
    stock.append(summary);
    for (const r of [...rows].sort(
      (a, b) =>
        rank(a) - rank(b) || left(a) - left(b) || a.made.localeCompare(b.made),
    )) {
      const card = document.createElement("article"),
        title = document.createElement("h3"),
        info = document.createElement("p"),
        flag = document.createElement("strong");
      title.textContent = r.food + " · " + r.grams + " g";
      info.textContent =
        "Batch " +
        r.batch +
        " · " +
        r.storage +
        " · Produced " +
        r.made +
        " · Expires " +
        (r.expires || "unknown");
      flag.textContent =
        left(r) < 0
          ? "Past entered date"
          : r.priority === "yes"
            ? "Rotate first"
            : left(r) <= 30
              ? "Due within 30 days"
              : "";
      card.append(
        title,
        info,
        flag,
        document.createElement("br"),
        button("Edit", () => {
          editing = r;
          for (const k of fields.slice(0, -1)) form.elements[k].value = r[k];
          form.elements.priority.checked = r.priority === "yes";
          $("#save-batch").textContent = "Update batch";
          form.elements.food.focus();
        }),
        button("Remove", () => {
          if (confirm("Remove " + r.food + " batch " + r.batch + "?"))
            commit(
              rows.filter((x) => x !== r),
              "Batch removed.",
            );
        }),
      );
      stock.append(card);
    }
  }
  form.onreset = () => {
    editing = null;
    $("#save-batch").textContent = "Add batch";
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      const r = normalize({
        ...Object.fromEntries(new FormData(form)),
        priority: form.elements.priority.checked ? "yes" : "no",
      });
      commit([...rows.filter((x) => x !== editing), r], "Batch saved.");
    } catch (e) {
      notice.textContent = e.message;
    }
  };
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(stored)) throw Error("Inventory is not a list of batches.");
    rows = [];
    unread = [];
    stored.forEach((item) => {
      try {
        rows.push(normalize({ ...item }));
      } catch {
        unread.push(item);
      }
    });
    render();
    if (unread.length)
      notice.textContent =
        unread.length === 1
          ? "One stored batch could not be read. The other batches are still shown, and you can export them as a backup."
          : unread.length +
            " stored batches could not be read. The readable batches are still shown, and you can export them as a backup.";
  } catch {
    notice.textContent =
      "Cannot read this inventory. Check browser storage before continuing.";
    form.inert = true;
    $("#import").disabled = true;
    $("#export").disabled = true;
  }
  $("#export").onclick = () => {
    const quote = (x) => '"' + String(x).replaceAll('"', '""') + '"';
    const csv = [
      fields.join(","),
      ...rows.map((r) => fields.map((k) => quote(r[k])).join(",")),
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "feathermeals-pantry.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  function parse(line) {
    const cells = [],
      cell = /(?:"((?:[^"]|"")*)"|([^",]*))(?:,|$)/y;
    while (cell.lastIndex < line.length) {
      const m = cell.exec(line);
      if (!m) throw Error("Invalid CSV quoting.");
      cells.push((m[1] ?? m[2]).replaceAll('""', '"'));
    }
    if (cells.length !== fields.length || line.endsWith(","))
      throw Error("Expected seven columns per batch.");
    return normalize(Object.fromEntries(fields.map((k, i) => [k, cells[i]])));
  }
  $("#import").onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 2000000) throw Error("Choose a CSV under 2 MB.");
      const [header, ...lines] = (await file.text()).trimEnd().split(/\r?\n/);
      if (header !== fields.join(",") || !lines.length)
        throw Error("Choose a populated FeatherMeals Pantry export.");
      const added = lines.map(parse);
      if (
        confirm(
          "Add " + added.length + " batches? Existing batches will be kept.",
        )
      )
        commit(rows.concat(added), "Imported " + added.length + " batches.");
    } catch (e) {
      notice.textContent = e.message;
    } finally {
      e.target.value = "";
    }
  };
  const profiles = [],
    estimate = $("#estimate"),
    reference = $("#reference"),
    duration = $("#duration");
  let foods = [],
    residual;
  function calculate() {
    const target = $("#profiles");
    target.replaceChildren();
    let daily = 0;
    profiles.forEach((profile, i) => {
      const kcal = window.featherDayNeed(profile, {
        miles: 0,
        elevation: 0,
      }).group;
      daily += kcal;
      const line = document.createElement("p");
      line.append(
        "Profile " +
          (i + 1) +
          " · " +
          profile.people +
          " × " +
          profile.age +
          " years · " +
          kcal +
          " kcal/day ",
        button("Remove profile", () => {
          profiles.splice(i, 1);
          calculate();
        }),
      );
      target.append(line);
    });
    const f = foods[reference.value];
    if (!f) return;
    if (!profiles.length) {
      estimate.textContent = "Add a profile to calculate your totals.";
      return;
    }
    if (!duration.value || !duration.checkValidity()) {
      estimate.textContent = "Enter whole days from 1 to 3,650.";
      return;
    }
    const total = daily * Number(duration.value),
      before = (total * 100) / f.per100g.kcal,
      dry = (before * (1 - f.per100g.water / 100)) / (1 - residual);
    const grams = (g) => Math.round(g).toLocaleString() + " g";
    estimate.textContent =
      daily.toLocaleString() +
      " kcal/day · " +
      total.toLocaleString() +
      " kcal total. " +
      f.name +
      ": " +
      grams(before) +
      " before drying (" +
      f.basis +
      ") → " +
      grams(dry) +
      " dried.";
  }
  $("#household").onsubmit = (e) => {
    e.preventDefault();
    const p = Object.fromEntries(new FormData(e.target));
    const profile = {
      sex: p.sex,
      age: +p.age,
      weightLb: +p.weight,
      heightIn: +p.height,
      activity: p.activity,
      people: +p.people,
    };
    if (window.featherDayNeed(profile, {}).group <= 0) {
      estimate.textContent = "Check profile values.";
      return;
    }
    profiles.push(profile);
    calculate();
  };
  duration.oninput = reference.onchange = calculate;
  fetch("data/ingredients.json")
    .then((r) => r.json())
    .then((data) => {
      residual = data.residualMoisture;
      for (const f of data.ingredients)
        $("#foods").append(new Option(f.name, f.name));
      foods = data.ingredients
        .filter((f) => !f.asIs && f.per100g.kcal > 0 && f.per100g.water < 100)
        .sort((a, b) => a.name.localeCompare(b.name));
      foods.forEach((f, i) => reference.add(new Option(f.name, i)));
      calculate();
    })
    .catch(
      () =>
        (estimate.textContent =
          "The ingredient library could not load. Reload to try again."),
    );
})();
