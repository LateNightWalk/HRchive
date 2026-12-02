import { useEffect, useId, useRef, useState } from "react";

export default function useFormFeedback(record: "Office" | "Position", onClose: () => void) {
  const formRef = useRef<HTMLFormElement>(null);
  const cancelRef = useRef<HTMLDialogElement>(null);
  const successRef = useRef<HTMLDialogElement>(null);
  const initial = useRef("");
  const [saved, setSaved] = useState(false);
  const id = useId();
  const snapshot = (form: HTMLFormElement) => JSON.stringify(Array.from(new FormData(form).entries()).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value.name]));
  useEffect(() => { if (formRef.current) initial.current = snapshot(formRef.current); }, []);
  useEffect(() => { if (saved && !successRef.current?.open) successRef.current?.showModal(); }, [saved]);

  const cancel = () => {
    if (formRef.current && snapshot(formRef.current) !== initial.current) cancelRef.current?.showModal();
    else onClose();
  };

  const dialogs = <>
    <dialog ref={cancelRef} className="shift-delete-dialog admin-confirm-dialog" aria-labelledby={`${id}-cancel-title`} aria-describedby={`${id}-cancel-description`}>
      <div className="admin-confirm-icon" aria-hidden="true"><img className="icon" src="/assets/employee-records/back.svg" alt="" /></div>
      <h2 id={`${id}-cancel-title`}>Discard unsaved changes?</h2>
      <div id={`${id}-cancel-description`} className="admin-confirm-description"><p>Are you sure you want to close this form without saving?</p><p className="admin-confirm-notice">Any unsaved information will be lost.</p></div>
      <div className="shift-delete-actions">
        <button type="button" autoFocus onClick={() => cancelRef.current?.close()}>Keep Editing</button>
        <button type="button" className="admin-confirm-submit is-danger" onClick={() => { cancelRef.current?.close(); onClose(); }}>Discard Changes</button>
      </div>
    </dialog>
    <dialog ref={successRef} className="shift-delete-dialog admin-confirm-dialog" aria-labelledby={`${id}-success-title`} aria-describedby={`${id}-success-description`} onClose={onClose}>
      <div className="admin-confirm-icon" aria-hidden="true"><img className="icon" src="/assets/document-management/check.svg" alt="" /></div>
      <h2 id={`${id}-success-title`}>Save complete</h2>
      <div id={`${id}-success-description`} className="admin-confirm-description"><p>The {record.toLowerCase()} record has been saved successfully.</p><p>You can now view it in {record === "Office" ? "Offices" : "Positions"}.</p></div>
      <div className="shift-delete-actions"><button type="button" autoFocus className="admin-confirm-submit employee-success-back" onClick={() => successRef.current?.close()}>Back to {record === "Office" ? "Offices" : "Positions"}</button></div>
    </dialog>
  </>;
  return { formRef, cancel, saved, markSaved: () => setSaved(true), dialogs };
}
