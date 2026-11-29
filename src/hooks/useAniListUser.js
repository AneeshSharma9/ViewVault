import { useState, useEffect } from "react";
import { auth, db } from "../utils/firebase";
import { ref, get, update } from "firebase/database";

// Per-user AniList username setting (stored at users/{uid}/settings/anilist).
const useAniListUser = () => {
    const [username, setUsername] = useState("");
    const [loading, setLoading] = useState(true);
    const [uid, setUid] = useState(null);

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(user => {
            if (user) {
                setUid(user.uid);
                const settingsRef = ref(db, `users/${user.uid}/settings/anilist`);
                get(settingsRef).then(snap => {
                    const val = snap.exists() ? snap.val() : null;
                    setUsername(val?.username || "");
                    setLoading(false);
                }).catch(() => setLoading(false));
            } else {
                setUid(null);
                setUsername("");
                setLoading(false);
            }
        });
        return () => unsubscribe();
    }, []);

    const saveUsername = async (name) => {
        const trimmed = (name || "").trim();
        setUsername(trimmed);
        const user = auth.currentUser;
        if (user) {
            try {
                await update(ref(db, `users/${user.uid}/settings/anilist`), { username: trimmed });
            } catch (error) {
                console.error("Error saving AniList username:", error);
            }
        }
        return trimmed;
    };

    return { username, saveUsername, loading, uid };
};

export default useAniListUser;
