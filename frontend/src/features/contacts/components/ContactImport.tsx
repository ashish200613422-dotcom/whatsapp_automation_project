import { useState, type FormEvent } from "react";
import { Download } from "lucide-react";

import { Action, Notice } from "../../../components/ui/ui";
import {
  downloadContactsTemplate,
  importContactsCsv,
} from "../services/contactApi";
import type { ImportSummary } from "../types";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // keep in sync with the backend limit

type ContactImportProps = {
  onClose: () => void;
  onImported: () => void;
  notify: (message: string) => void;
};

export function ContactImport({ onClose, onImported, notify }: ContactImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [allOptedIn, setAllOptedIn] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  // Changing the key resets the file input after "Import another file"
  const [inputKey, setInputKey] = useState(0);

  function chooseFile(selected: File | null) {
    setError("");

    if (!selected) {
      setFile(null);
      return;
    }

    if (!/\.csv$/i.test(selected.name)) {
      setFile(null);
      setError("Please choose a .csv file.");
      return;
    }

    if (selected.size > MAX_FILE_SIZE) {
      setFile(null);
      setError("This file is larger than 5 MB.");
      return;
    }

    setFile(selected);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!file || uploading) {
      return;
    }

    try {
      setUploading(true);
      setError("");

      const result = await importContactsCsv(file, {
        defaultOptedIn: allOptedIn,
      });

      setSummary(result);
      onImported();

      notify(
        result.created > 0
          ? `${result.created} contact${result.created === 1 ? "" : "s"} imported.`
          : "No new contacts were imported.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function downloadTemplate() {
    try {
      await downloadContactsTemplate();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not download the sample file.");
    }
  }

  function importAnother() {
    setSummary(null);
    setFile(null);
    setAllOptedIn(false);
    setError("");
    setInputKey((key) => key + 1);
  }

  // ----------------------------------------
  // RESULT VIEW
  // ----------------------------------------

  if (summary) {
    return (
      <div className="form">
        <div className="table-scroll">
          <table>
            <tbody>
              <tr><td>Rows in file</td><td><b>{summary.totalRows}</b></td></tr>
              <tr><td>Contacts added</td><td><b>{summary.created}</b></td></tr>
              <tr><td>Already in your contacts (skipped)</td><td><b>{summary.alreadyExisting}</b></td></tr>
              <tr><td>Repeated within the file (skipped)</td><td><b>{summary.duplicatesInFile}</b></td></tr>
              <tr><td>Rows with problems</td><td><b>{summary.invalid}</b></td></tr>
            </tbody>
          </table>
        </div>

        {summary.errors.length > 0 && (
          <>
            <div className="table-scroll" style={{ maxHeight: 220, overflowY: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>ROW</th>
                    <th>PHONE</th>
                    <th>PROBLEM</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.errors.map((item) => (
                    <tr key={`${item.row}-${item.phone}`}>
                      <td>{item.row}</td>
                      <td>{item.phone || "-"}</td>
                      <td>{item.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {summary.errorsTruncated && (
              <small>Showing the first {summary.errors.length} problems only.</small>
            )}
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="button button-secondary" onClick={importAnother}>
            Import another file
          </button>
          <Action onClick={onClose}>Done</Action>
        </div>
      </div>
    );
  }

  // ----------------------------------------
  // UPLOAD FORM
  // ----------------------------------------

  return (
    <form className="form" onSubmit={submit}>
      <label>
        CSV file
        <input
          key={inputKey}
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
        />
        <small>
          Columns: name, phone, email, segment, opted_in, opted_out, suppressed, tags, and attribute_ followed by a custom field key. Only phone is required.
          Separate multiple tags with |. Attribute keys must match a custom field defined in your workspace.
          Up to 5 MB and 10,000 rows. Numbers without a country code use the default
          country code.
        </small>
      </label>

      <div>
        <button type="button" className="button button-secondary" onClick={downloadTemplate}>
          <Download size={15} />
          Download sample CSV
        </button>
      </div>

      <label className="consent">
        <input
          type="checkbox"
          checked={allOptedIn}
          onChange={(event) => setAllOptedIn(event.target.checked)}
        />
        Everyone in this file has agreed to receive WhatsApp messages from my business.
        Applies only to rows with no opted_in value.
      </label>

      <Notice>
        Contacts without confirmed consent are saved, but campaigns can only be sent to
        opted-in contacts. Numbers that already exist are skipped and never overwritten.
      </Notice>

      {error && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="button button-secondary" onClick={onClose}>
          Cancel
        </button>
        <Action type="submit" disabled={!file || uploading}>
          {uploading ? "Importing..." : "Import contacts"}
        </Action>
      </div>
    </form>
  );
}
