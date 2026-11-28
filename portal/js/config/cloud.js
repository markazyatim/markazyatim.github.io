import { auth, db } from "./firebase.js";
import { addDoc, collection } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

export const CLOUD_NAME = "li5arsxx";
export const UPLOAD_PRESET = "markaz";
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_EDGE = 1920;

async function compressImage(file) {
    if (!(file instanceof File) || !file.type.startsWith("image/")) {
        throw new Error("Pilih file gambar yang valid.");
    }
    if (file.size > MAX_IMAGE_BYTES) {
        throw new Error("Ukuran gambar maksimal 12 MB.");
    }
    if (!window.createImageBitmap) {
        throw new Error("Browser ini tidak mendukung kompresi gambar. Perbarui browser lalu coba lagi.");
    }

    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) {
        bitmap.close();
        throw new Error("Browser tidak dapat memproses gambar.");
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((result) => {
            if (result) resolve(result);
            else reject(new Error("Gagal mengompres gambar."));
        }, "image/webp", 0.82);
    });

    const baseName = file.name.replace(/\.[^.]+$/, "") || "gambar";
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
}

export async function uploadImageToCloudinary(fileObject, context = "umum") {
    const image = await compressImage(fileObject);
    if (!/^[a-zA-Z0-9_-]+$/.test(context)) {
        throw new Error("Kategori gambar tidak valid.");
    }

    const formData = new FormData();
    formData.append("file", image);
    formData.append("upload_preset", UPLOAD_PRESET);
    formData.append("public_id", `markaz/${context}/${crypto.randomUUID()}`);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
        method: "POST",
        body: formData
    });
    const result = await response.json();
    if (!response.ok || !result.secure_url || !result.public_id) {
        console.error("Cloudinary upload failed:", result);
        throw new Error(result.error?.message || "Gagal mengunggah gambar ke Cloudinary.");
    }

    const media = {
        url: result.secure_url,
        public_id: result.public_id,
        cloud_name: CLOUD_NAME,
        context,
        original_name: fileObject.name,
        stored_name: image.name,
        format: result.format || image.type,
        bytes: result.bytes || image.size,
        uploaded_at: new Date().toISOString(),
        uploaded_by: auth.currentUser?.uid || null
    };
    const mediaRef = await addDoc(collection(db, "cloudinary_media"), media);
    return { ...media, id: mediaRef.id };
}

export async function downloadCloudinaryImage(media) {
    const response = await fetch(media.url);
    if (!response.ok) throw new Error("Gambar tidak dapat diunduh.");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = media.stored_name || `${media.public_id.split("/").pop()}.${media.format || "image"}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
