// portal/js/utils/excel.js
import { tampilkanNotifikasi } from './ui.js';

/**
 * Fungsi mengekspor tabel HTML menjadi file Excel (.xlsx)
 * @param {string} tableId - ID dari elemen <table>
 * @param {string} namaFile - Nama file hasil unduhan
 */
export function exportKeExcel(tableId, namaFile) {
    try {
        const table = document.getElementById(tableId);
        if (!table) throw new Error("Tabel tidak ditemukan");

        // Menggunakan library XLSX (SheetJS) dari CDN HTML
        const workbook = XLSX.utils.table_to_book(table, { sheet: "Data" });
        XLSX.writeFile(workbook, `${namaFile}.xlsx`);
        
        tampilkanNotifikasi(`File ${namaFile}.xlsx berhasil diunduh!`, 'success');
    } catch (error) {
        console.error(error);
        tampilkanNotifikasi("Gagal mengekspor Excel.", 'error');
    }
}