import { db } from '../portal/js/config/firebase.js';
import {
    collection,
    onSnapshot,
    orderBy,
    query
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

export function subscribePublicInventory(onItems, onError) {
    const inventoryQuery = query(
        collection(db, "inventaris_publik"),
        orderBy("nama_barang")
    );
    return onSnapshot(inventoryQuery, (snapshot) => {
        onItems(snapshot.docs.map((documentSnapshot) => ({
            id: documentSnapshot.id,
            ...documentSnapshot.data()
        })));
    }, onError);
}
