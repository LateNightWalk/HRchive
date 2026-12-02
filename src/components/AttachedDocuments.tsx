import { useEffect, useId, useRef, useState } from "react";

export default function AttachedDocuments({ owner }: { owner: string }) {
  const [documents, setDocuments] = useState([
    ["Resume.pdf", "Apr 12, 2025"],
    ["Contract.pdf", "Apr 10, 2025"],
    ["Certificate.pdf", "Mar 28, 2025"],
  ]);
  const [selected, setSelected] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const fallbackRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (selected && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [selected]);

  return <>
    <h2 className="linked-title" ref={fallbackRef} tabIndex={-1}>Attached Documents <b>{documents.length}</b></h2>
    <div className="documents">
      {documents.map(([name, date]) => <div key={name}>
        <span className="doc-icon"><img className="icon" src="/assets/employee-records/file.svg" alt="" /></span>
        <span><strong>{name}</strong><small>Uploaded on {date}</small></span>
        <button type="button"><img className="icon" src="/assets/employee-records/eye.svg" alt="" /> View</button>
        <button className="danger" type="button" aria-label={`Remove ${name}`} onClick={(event) => { triggerRef.current = event.currentTarget; setSelected(name); }}><img className="icon" src="/assets/employee-records/trash.svg" alt="" /> Remove</button>
      </div>)}
      {!documents.length && <p className="empty">No attached documents.</p>}
    </div>
    <dialog ref={dialogRef} className="shift-delete-dialog admin-confirm-dialog" aria-labelledby={titleId} aria-describedby={descriptionId} onClose={() => {
      setSelected(null);
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
      else fallbackRef.current?.focus();
    }}>
      <div className="admin-confirm-icon" aria-hidden="true"><img className="icon" src="/assets/employee-records/trash.svg" alt="" /></div>
      <h2 id={titleId}>Remove document?</h2>
      <div id={descriptionId} className="admin-confirm-description">
        <p>Remove <strong>{selected}</strong> from the attached documents?</p>
        <p>Record: <strong>{owner}</strong></p>
        <p className="admin-confirm-notice">This removes the sample document from this preview only.</p>
      </div>
      <div className="shift-delete-actions">
        <button type="button" autoFocus onClick={() => dialogRef.current?.close()}>Cancel</button>
        <button type="button" className="admin-confirm-submit is-danger" onClick={() => { setDocuments((items) => items.filter(([name]) => name !== selected)); dialogRef.current?.close(); }}>Remove</button>
      </div>
    </dialog>
  </>;
}
