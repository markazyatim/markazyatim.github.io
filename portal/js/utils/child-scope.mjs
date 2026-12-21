function normalizeAssignment(value) {
    return String(value || "")
        .normalize("NFKC")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("id-ID");
}

export function isChildActive(childData = {}) {
    const status = normalizeAssignment(childData?.status);
    if (!status) return true;
    return !/\b(alumni|tidak aktif|nonaktif|keluar)\b/i.test(status);
}

function assignmentNames(value) {
    return String(value || "")
        .split(/[;,]/)
        .map(normalizeAssignment)
        .filter(Boolean);
}

export function isChildScopeRestricted(context) {
    const employee = context?.employee || {};
    const roles = Array.isArray(employee.roles) ? employee.roles : [employee.role].filter(Boolean);
    return !roles.includes("Super Admin") && roles.some((role) => role === "Musyrif" || role === "Pengasuh");
}

export function filterChildrenForEmployee(children, context, { includeInactive = false } = {}) {
    const activeChildren = includeInactive
        ? children
        : children.filter(({ data = {} }) => isChildActive(data));
    const employee = context?.employee || {};
    const roles = Array.isArray(employee.roles) ? employee.roles : [employee.role].filter(Boolean);
    if (!isChildScopeRestricted(context)) return activeChildren;

    const employeeName = normalizeAssignment(employee.nama);
    const employeeDorm = normalizeAssignment(employee.asrama);
    return activeChildren.filter(({ data = {} }) => {
        const assignedMusyrifs = assignmentNames(data.musyrif || data.halaqoh);
        const isAssignedMusyrif = roles.includes("Musyrif")
            && (data.musyrif_uid === context.uid
                || Boolean(employeeName && assignedMusyrifs.includes(employeeName)));
        const isAssignedDorm = roles.includes("Pengasuh")
            && Boolean(employeeDorm && normalizeAssignment(data.asrama) === employeeDorm);
        return isAssignedMusyrif || isAssignedDorm;
    });
}

export function childScopeEmptyMessage(context) {
    const employee = context?.employee || {};
    const roles = Array.isArray(employee.roles) ? employee.roles : [employee.role].filter(Boolean);
    if (roles.includes("Pengasuh") && !normalizeAssignment(employee.asrama)) {
        return "Asrama belum ditetapkan pada profil pegawai. Hubungi Super Admin.";
    }
    if (roles.includes("Musyrif") && !normalizeAssignment(employee.nama)) {
        return "Nama pegawai belum tersedia untuk mencocokkan penugasan Musyrif. Hubungi Super Admin.";
    }
    return "Belum ada anak yang sesuai dengan penugasan Anda.";
}
