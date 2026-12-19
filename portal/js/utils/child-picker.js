import { auth, db } from "../config/firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { childScopeEmptyMessage, filterChildrenForEmployee } from "./child-scope.mjs?v=20261129-1";

export async function loadChildPickerContext() {
    const user = auth.currentUser;
    if (!user) throw new Error("Sesi login berakhir. Silakan masuk kembali.");

    const profileSnapshot = await getDoc(doc(db, "pegawai", user.uid));
    if (!profileSnapshot.exists()) throw new Error("Data pegawai tidak ditemukan. Hubungi Super Admin.");
    return { uid: user.uid, employee: profileSnapshot.data() };
}

export function renderChildRadioPicker(container, children, context, {
    groupName,
    legend = "Nama anak",
    labelForChild = (child) => child.data.nama || "Anak",
    valueForChild = (child) => child.id,
    childIdForChild = (child) => child.id,
    emptyMessage
}) {
    const selectedValue = container.querySelector('input[type="radio"]:checked')?.value || "";
    const eligibleChildren = filterChildrenForEmployee(children, context);
    const legendElement = document.createElement("legend");
    legendElement.textContent = legend;

    const list = document.createElement("div");
    list.className = "child-radio-list";
    list.setAttribute("role", "radiogroup");
    list.setAttribute("aria-label", legend);

    eligibleChildren.forEach((child, index) => {
        const value = String(valueForChild(child) ?? "");
        const childId = String(childIdForChild(child) ?? "");
        if (!value || !childId) return;

        const input = document.createElement("input");
        input.type = "radio";
        input.name = groupName;
        input.value = value;
        input.required = true;
        input.id = `${groupName}-${index}`;
        input.dataset.childId = childId;
        input.dataset.childName = String(child.data.nama || labelForChild(child));
        input.checked = value === selectedValue;

        const label = document.createElement("label");
        label.className = "child-radio-option";
        label.htmlFor = input.id;
        const text = document.createElement("span");
        text.textContent = labelForChild(child);
        label.append(input, text);
        list.appendChild(label);
    });

    const empty = document.createElement("p");
    empty.className = "child-radio-empty";
    empty.textContent = eligibleChildren.length
        ? ""
        : (emptyMessage || childScopeEmptyMessage(context));
    empty.hidden = eligibleChildren.length > 0;
    container.replaceChildren(legendElement, list, empty);
}

export function getSelectedChildRadio(container) {
    const selected = container.querySelector('input[type="radio"]:checked');
    if (!selected) return null;
    return {
        value: selected.value,
        childId: selected.dataset.childId,
        name: selected.dataset.childName
    };
}
