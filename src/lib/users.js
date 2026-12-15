// lib/users.js
//
// Accounts and approvals.
//
//   users/{uid} {
//     name, email,
//     requestedRole,                 // what the person asked for at sign-up
//     role,                          // what the approver granted
//     status: "pending" | "approved" | "rejected",
//     createdAt, approvedBy, approvedAt, rejectedBy, rejectedAt
//   }
//   meta/bootstrap { firstUid, createdAt }   // exists once the first account is made

import {
  createUserWithEmailAndPassword,
  deleteUser,
} from "firebase/auth";
import {
  collection, doc, deleteDoc, updateDoc, setDoc, onSnapshot,
  runTransaction, serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../firebase";

// Creates the Firebase account + the access doc. The very FIRST account ever
// created becomes an approved Admin; everyone else starts as "pending".
export async function requestAccess({ name, email, password, role }) {
  const cleanEmail = email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  try {
    await runTransaction(db, async (tx) => {
      const bootRef = doc(db, "meta", "bootstrap");
      const userRef = doc(db, "users", cred.user.uid);
      const boot = await tx.get(bootRef);
      if (!boot.exists()) {
        tx.set(bootRef, { firstUid: cred.user.uid, createdAt: serverTimestamp() });
        tx.set(userRef, {
          name: name.trim(), email: cleanEmail,
          requestedRole: role, role: "Admin", status: "approved",
          createdAt: serverTimestamp(), approvedAt: serverTimestamp(), approvedBy: "system (first account)",
        });
      } else {
        // every account after the first one waits in Pending until a Director / Admin approves it (nobody can self-approve as Admin)
        tx.set(userRef, {
          name: name.trim(), email: cleanEmail,
          requestedRole: role, role: null, status: "pending",
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    console.error("Sign-up failed while saving the access record:", err);
    // Keep the reason FIRST: deleting the login switches the screen back to Sign in at once, and that screen shows this reason
    try { sessionStorage.setItem("signupError", JSON.stringify({ code: err?.code || "", message: err?.message || "" })); } catch { /* ignore */ }
    // Don't leave a half-created account behind.
    try { await deleteUser(cred.user); } catch { /* ignore */ }
    throw err;
  }
}

// For a login that exists but has no access record (an earlier sign-up that failed half way): puts it in Pending.
// Allowed by the rules only as pending with no role, for your own uid.
export function requestAccessAgain({ uid, email, name }) {
  return setDoc(doc(db, "users", uid), {
    name: (name || String(email || "").split("@")[0] || "New user").trim(), email: String(email || "").toLowerCase(),
    requestedRole: "Employee", role: null, status: "pending", createdAt: serverTimestamp(),
  });
}

// Reads every user and sorts them here (oldest first). The list is NOT sorted by the database (orderBy "createdAt"),
// because a user record without a createdAt value would then be left out of the Approvals page completely.
const createdMs = (u) => (u.createdAt && typeof u.createdAt.toMillis === "function" ? u.createdAt.toMillis() : 0);
export function listenUsers(callback, onError) {
  return onSnapshot(
    collection(db, "users"),
    (snap) => callback(snap.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => createdMs(a) - createdMs(b))),
    onError
  );
}

export function approveUser(uid, role, approvedBy) {
  return updateDoc(doc(db, "users", uid), {
    status: "approved", role, approvedBy, approvedAt: serverTimestamp(),
  });
}

export function rejectUser(uid, rejectedBy) {
  return updateDoc(doc(db, "users", uid), {
    status: "rejected", role: null, rejectedBy, rejectedAt: serverTimestamp(),
  });
}

export function changeRole(uid, role) {
  return updateDoc(doc(db, "users", uid), { role });
}

// Removes the access record. (A browser app cannot delete another person's
// Firebase Auth login; without this doc they have no access to anything.)
export function deleteUserAccess(uid) {
  return deleteDoc(doc(db, "users", uid));
}
