"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useMutation, useQuery } from "convex/react";
import { CheckCircle2, FileUp, ImageIcon, Loader2, Trash2, XCircle } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

export function EvidenceUploader({ caseId }: { caseId: Id<"cases"> }) {
  const docs = useQuery(api.documents.listByCase, { caseId });
  const generateUploadUrl = useMutation(api.documents.generateUploadUrl);
  const createDoc = useMutation(api.documents.create);
  const removeDoc = useMutation(api.documents.remove);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploads, setUploads] = useState<
    { name: string; status: "uploading" | "accepted" | "failed"; message?: string }[]
  >([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const exhibits = (docs ?? []).filter((d) => d.kind === "exhibit");
  const maxBytes = 15 * 1024 * 1024;
  const acceptedTypes = ["image/", "application/pdf"];

  async function upload(files: FileList | File[]) {
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        const validType =
          acceptedTypes.some((type) => file.type.startsWith(type)) ||
          /\.(heic|heif)$/i.test(file.name);
        if (!validType || file.size > maxBytes) {
          setUploads((current) => [
            { name: file.name, status: "failed", message: "Unsupported type or over 15 MB" },
            ...current,
          ]);
          continue;
        }
        setUploads((current) => [{ name: file.name, status: "uploading" }, ...current]);
        const url = await generateUploadUrl();
        const r = await fetch(url, {
          method: "POST",
          headers: { "content-type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!r.ok) {
          setUploads((current) =>
            current.map((item) =>
              item.name === file.name
                ? { ...item, status: "failed", message: "Upload failed" }
                : item,
            ),
          );
          continue;
        }
        const { storageId } = await r.json();
        const documentId = await createDoc({
          caseId,
          kind: "exhibit",
          pdfStorageId: storageId,
          formData: {
            name: file.name,
            size: file.size,
            type: file.type,
            uploadedAt: Date.now(),
            status: "accepted",
            virusScan: "Production virus scanning required before launch",
          },
        });
        setUploads((current) =>
          current.map((item) =>
            item.name === file.name ? { ...item, status: "accepted" } : item,
          ),
        );
        if (file.type.startsWith("image/")) {
          fetch("/api/evidence/analyze", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ caseId, documentId }),
          }).catch(() => {});
        }
      }
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) upload(e.dataTransfer.files);
  }

  return (
    <div className="space-y-3">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed p-6 text-center text-xs transition ${
          dragging ? "border-primary bg-accent" : "hover:bg-accent/50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,.pdf,.heic,.heif"
          className="hidden"
          onChange={(e) => e.target.files && upload(e.target.files)}
        />
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-accent text-primary">
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <FileUp className="h-5 w-5" />
          )}
        </span>
        <span className="text-sm font-medium">
          {busy ? "Uploading..." : "Drop photos, receipts, contracts, or PDFs here"}
        </span>
        <span className="mt-1 text-muted-foreground">
          PDF, JPG, PNG, HEIC, and HEIF up to 15 MB each. Images are analyzed automatically.
        </span>
      </label>

      {uploads.length > 0 && (
        <ul className="space-y-2">
          {uploads.slice(0, 4).map((item, index) => (
            <li
              key={`${item.name}-${index}`}
              className="flex items-center justify-between gap-3 rounded-md border bg-background px-3 py-2 text-xs"
            >
              <span className="truncate">{item.name}</span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                {item.status === "uploading" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {item.status === "accepted" && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                {item.status === "failed" && <XCircle className="h-3.5 w-3.5 text-destructive" />}
                {item.message ?? item.status}
              </span>
            </li>
          ))}
        </ul>
      )}

      {exhibits.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {exhibits.map((d) => (
            <EvidenceTile key={d._id} doc={d} onDelete={() => removeDoc({ documentId: d._id })} />
          ))}
        </ul>
      )}
    </div>
  );
}

function EvidenceTile({ doc, onDelete }: { doc: any; onDelete: () => void }) {
  const url = useQuery(
    api.documents.getUrl,
    doc.pdfStorageId ? { storageId: doc.pdfStorageId } : "skip",
  );
  const isImage = (doc.formData?.type ?? "").startsWith("image/");
  return (
    <li className="overflow-hidden rounded-md border bg-card">
      <a href={url ?? "#"} target="_blank" className="block hover:bg-accent" title={doc.formData?.name}>
        {isImage && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={doc.formData?.name ?? "evidence"}
            className="h-24 w-full object-cover"
          />
        ) : (
          <div className="flex h-24 flex-col items-center justify-center gap-2 p-2 text-center text-xs text-muted-foreground">
            <ImageIcon className="h-5 w-5" />
            <span className="line-clamp-2">{doc.formData?.name ?? "file"}</span>
          </div>
        )}
      </a>
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <div className="min-w-0">
          <div className="truncate text-[10px] text-muted-foreground">
            {doc.formData?.name}
          </div>
          <div className="text-[10px] text-success">
            {doc.formData?.status ?? doc.reviewStatus ?? "accepted"}
          </div>
        </div>
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            if (confirm("Remove this evidence file from the case?")) onDelete();
          }}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Delete ${doc.formData?.name ?? "evidence"}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}
