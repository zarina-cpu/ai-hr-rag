"use client";

import { useEffect, useRef, useState } from "react";
import { copy, LOCALES } from "@/lib/i18n.js";

const LOCALE_LABEL = { ru: "RU", uz: "UZ", en: "EN" };
const NAV = [
  { href: "#reglament", key: "reglament" },
  { href: "#leave", key: "leave" },
  { href: "#pay", key: "pay" },
  { href: "#dress", key: "dress" },
  { href: "#contacts", key: "contacts" },
];

function usePersistent(key, fallback) {
  const [value, setValue] = useState(fallback);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const stored = window.localStorage.getItem(key);
    if (stored) setValue(stored);
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(key, value);
  }, [key, value, ready]);
  return [value, setValue];
}

export default function Consultant() {
  const [locale, setLocale] = usePersistent("saflor-locale", "ru");
  const [theme, setTheme] = usePersistent("saflor-theme", "light");
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [indexed, setIndexed] = useState(false);
  const [driveConfigured, setDriveConfigured] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [upload, setUpload] = useState({ title: "", category: "reglament", locale: "ru" });
  const [documents, setDocuments] = useState([]);
  const [notice, setNotice] = useState("");
  const [uploadNotice, setUploadNotice] = useState("");
  const [copied, setCopied] = useState("");
  const [preview, setPreview] = useState(null);
  const [openSource, setOpenSource] = useState(null);
  const listRef = useRef(null);
  const queueRef = useRef(Promise.resolve());
  const turnsRef = useRef([]);
  const text = copy[LOCALES.includes(locale) ? locale : "ru"];

  turnsRef.current = turns;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.theme = theme;
  }, [locale, theme]);

  function applyDocPayload(data) {
    setIndexed(Boolean(data.indexed));
    setDriveConfigured(Boolean(data.driveConfigured));
    setDocuments(Array.isArray(data.documents) ? data.documents : []);
  }

  async function refreshDocuments() {
    const data = await fetch("/api/documents").then((res) => res.json());
    applyDocPayload(data);
    return data;
  }

  useEffect(() => {
    refreshDocuments().catch(() => setIndexed(false));
  }, []);

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "end" });
  }, [turns, busy, chatOpen]);

  function ask(nextQuestion) {
    const q = (nextQuestion ?? question).trim();
    if (!q) return;
    setChatOpen(true);
    setQuestion("");
    queueRef.current = queueRef.current.then(() => sendQuestion(q)).catch(() => {});
  }

  async function sendQuestion(q) {
    setBusy(true);
    const history = turnsRef.current
      .filter((turn) => turn.sources?.length)
      .slice(-4)
      .flatMap((turn) => [
        { role: "user", text: turn.question },
        { role: "assistant", text: turn.answer },
      ]);
    setTurns((prev) => [...prev, { question: q, answer: "", sources: [], pending: true }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, locale, history }),
      });
      const data = await res.json().catch(() => ({}));
      const answer = data.answer || text.errorGeneric;
      setTurns((prev) => {
        const next = [...prev];
        const index = next.findLastIndex((turn) => turn.pending && turn.question === q);
        const at = index === -1 ? next.length - 1 : index;
        next[at] = {
          question: q,
          answer,
          sources: data.sources || [],
          pending: false,
          failed: data.status === "error" || !data.answer,
        };
        return next;
      });
      if (data.status === "ok") setIndexed(true);
      if (data.status === "no_index") setIndexed(false);
    } catch {
      setTurns((prev) => {
        const next = [...prev];
        const index = next.findLastIndex((turn) => turn.pending && turn.question === q);
        const at = index === -1 ? next.length - 1 : index;
        next[at] = {
          question: q,
          answer: text.errorGeneric,
          sources: [],
          pending: false,
          failed: true,
        };
        return next;
      });
    } finally {
      setBusy(false);
    }
  }

  async function buildIndex() {
    setBusy(true);
    setNotice(driveConfigured ? text.refreshingDrive : text.buildingIndex);
    try {
      const res = await fetch(driveConfigured ? "/api/sync" : "/api/index", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      const data = await res.json();
      if (data.status === "ok") {
        setIndexed(true);
        setNotice("");
      } else {
        setNotice(data.answer || text.errorGeneric);
      }
    } catch {
      setNotice(text.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  function noticeFromError(data) {
    if (data?.error === "drive_write") return text.driveWriteDenied;
    if (data?.error === "too_large") return text.tooLarge;
    if (data?.error === "empty") return text.emptyFile;
    if (data?.error === "upload_failed") return text.uploadFailed;
    return text.uploadFailed;
  }

  async function onUpload(event) {
    event.preventDefault();
    const file = event.target.file.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setUploadNotice(text.tooLarge);
      return;
    }
    setBusy(true);
    setUploadNotice(text.uploadSaving);
    try {
      let res;
      const mimeType = file.type || "application/octet-stream";
      const signed = await fetch("/api/documents/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: file.name, contentType: mimeType, size: file.size }),
      });
      const signPayload = await signed.json().catch(() => ({}));
      if (signed.ok && signPayload.url && signPayload.key) {
        const put = await fetch(signPayload.url, {
          method: "PUT",
          headers: { "Content-Type": signPayload.contentType || mimeType },
          body: file,
        });
        if (!put.ok) {
          setUploadNotice(text.uploadFailed);
          return;
        }
        res = await fetch("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storageKey: signPayload.key,
            filename: file.name,
            title: upload.title || file.name,
            category: upload.category,
            locale: upload.locale,
            mimeType,
          }),
        });
      } else if (file.size > 4 * 1024 * 1024) {
        setUploadNotice(signPayload.error === "too_large" ? text.tooLarge : text.uploadFailed);
        return;
      } else {
        const form = new FormData();
        form.set("file", file);
        form.set("locale", upload.locale);
        form.set("title", upload.title || file.name);
        form.set("category", upload.category);
        res = await fetch("/api/documents", { method: "POST", body: form });
      }
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadNotice(res.status === 413 ? text.tooLarge : noticeFromError(payload));
        return;
      }
      await refreshDocuments();
      setUploadNotice(
        payload.stored === "drive"
          ? text.uploadedOk
          : payload.stored === "neon" || payload.warning === "drive_write"
            ? text.uploadedNeon
            : text.uploadedLocal
      );
      setUpload({ title: "", category: upload.category, locale: upload.locale });
      event.target.reset();
    } catch {
      setUploadNotice(text.emptyFile);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id) {
    if (!id) return;
    if (!window.confirm(text.confirmDelete)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/documents?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadNotice(noticeFromError(payload));
        return;
      }
      await refreshDocuments();
      setUploadNotice(text.deletedOk);
    } catch {
      setUploadNotice(text.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function copyValue(value) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(text.copied);
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("");
    }
  }

  function openChat() {
    setNotice("");
    setChatOpen(true);
    setMenuOpen(false);
  }

  function driveHref(source) {
    const driveId = source?.driveId;
    if (driveId) return `https://drive.google.com/file/d/${driveId}/view`;
    const path = String(source?.path || "");
    if (path.startsWith("http")) return path;
    return "";
  }

  async function openDocumentPreview(doc) {
    if (!doc) return;
    if (String(doc.body || "").trim()) {
      setPreview({ title: doc.title, body: doc.body, driveId: doc.driveId, path: doc.path });
      return;
    }
    setPreview({ title: doc.title, body: text.sending, driveId: doc.driveId, path: doc.path });
    try {
      const res = await fetch(`/api/documents?id=${encodeURIComponent(doc.driveId || doc.id)}`);
      const data = await res.json().catch(() => ({}));
      setPreview({
        title: data.title || doc.title,
        body: String(data.body || "").trim() || text.previewEmpty,
        driveId: data.driveId || doc.driveId,
        path: data.path || doc.path,
      });
    } catch {
      setPreview({ title: doc.title, body: text.previewEmpty, driveId: doc.driveId, path: doc.path });
    }
  }

  const cardAnchor = {
    reglament: "reglament",
    leave: "leave",
    sick: "leave",
    pay: "pay",
    dress: "dress",
    guides: "leave",
    price: "dress",
    onboard: "reglament",
  };

  function isUploadedDoc(doc) {
    return doc.source === "upload" || Boolean(doc.storageKey);
  }

  const uploadedDocs = documents.filter(
    (doc) => isUploadedDoc(doc) && (!doc.locale || doc.locale === locale)
  );

  function askAboutUpload(title) {
    return String(text.askUploaded || "").replace("{title}", title || "document");
  }

  function sectionTiles() {
    const extrasByCategory = new Map();
    const unmatched = [];
    const cardIds = new Set(text.cards.map((card) => card.id));
    for (const doc of uploadedDocs) {
      if (cardIds.has(doc.category)) {
        const list = extrasByCategory.get(doc.category) || [];
        list.push(doc);
        extrasByCategory.set(doc.category, list);
      } else {
        unmatched.push(doc);
      }
    }
    const tiles = [];
    for (const card of text.cards) {
      tiles.push({ kind: "card", key: card.id, card });
      for (const doc of extrasByCategory.get(card.id) || []) {
        tiles.push({ kind: "upload", key: doc.id, card, doc });
      }
    }
    for (const doc of unmatched) {
      tiles.push({ kind: "upload", key: doc.id, doc });
    }
    return tiles;
  }

  return (
    <div className="portal">
      <header className="site-header">
        <a className="brand" href="#top">
          <span className="mark" aria-hidden="true" />
          <span>
            <span className="brand-name">{text.brand}</span>
            <span className="tag">{text.tagline}</span>
          </span>
        </a>
        <nav className={`nav ${menuOpen ? "open" : ""}`} aria-label="Page">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
              {text.nav[item.key]}
            </a>
          ))}
        </nav>
        <div className="controls">
          <button type="button" className="pill ghost menu-btn" onClick={() => setMenuOpen((v) => !v)}>
            {text.menu}
          </button>
          <div className="seg round" role="group" aria-label="Language">
            {LOCALES.map((code) => (
              <button
                key={code}
                type="button"
                className={locale === code ? "on" : ""}
                onClick={() => setLocale(code)}
              >
                {LOCALE_LABEL[code]}
              </button>
            ))}
          </div>
          <div className="seg round" role="group" aria-label="Theme">
            <button type="button" className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}>
              {text.themeLight}
            </button>
            <button type="button" className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")}>
              {text.themeDark}
            </button>
          </div>
          <button type="button" className="pill ghost" onClick={() => setUploadOpen(true)}>
            {text.upload}
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="top">
          <p className="badge">{text.badge}</p>
          <h1>{text.heroTitle}</h1>
          <p className="lede">{text.empty}</p>
          <div className="hero-actions">
            <button type="button" className="pill primary" onClick={openChat}>
              {text.askHero}
            </button>
            <a className="pill ghost" href="#sections">
              {text.sectionsCta}
            </a>
          </div>
          {!driveConfigured ? (
            <div className="banner">
              <p>{text.driveMissing}</p>
            </div>
          ) : null}
          {!indexed ? (
            <div className="banner">
              <p>{text.missingIndex}</p>
              <button type="button" className="pill primary" onClick={buildIndex} disabled={busy}>
                {notice === text.buildingIndex || notice === text.refreshingDrive
                  ? notice
                  : driveConfigured
                    ? text.refreshDrive
                    : text.buildIndex}
              </button>
            </div>
          ) : driveConfigured ? (
            <div className="hero-actions" style={{ marginTop: "1rem" }}>
              <button type="button" className="pill ghost" onClick={buildIndex} disabled={busy}>
                {notice === text.refreshingDrive ? text.refreshingDrive : text.refreshDrive}
              </button>
            </div>
          ) : null}
          {notice && indexed && notice !== text.errorGeneric ? <p className="notice-line">{notice}</p> : null}
        </section>

        <section className="band" id="sections">
          <h2>{text.sectionsTitle}</h2>
          <div className="card-grid">
            {sectionTiles().map((tile) =>
              tile.kind === "card" ? (
                <article
                  key={tile.key}
                  className="tile"
                  id={cardAnchor[tile.card.id] === tile.card.id ? tile.card.id : undefined}
                >
                  <h3>{tile.card.title}</h3>
                  <p>{tile.card.text}</p>
                  <button type="button" className="text-btn" onClick={() => ask(tile.card.question)}>
                    {text.askTopic}
                  </button>
                </article>
              ) : (
                <article key={tile.key} className="tile">
                  <button type="button" className="tile-open" onClick={() => openDocumentPreview(tile.doc)}>
                    <h3>{tile.doc.title}</h3>
                    <p>{tile.card?.title || text.uploadedDocLead}</p>
                  </button>
                  <button type="button" className="text-btn" onClick={() => ask(askAboutUpload(tile.doc.title))}>
                    {text.askTopic}
                  </button>
                </article>
              )
            )}
          </div>
        </section>

        <section className="band" id="contacts">
          <h2>{text.contactsTitle}</h2>
          <div className="card-grid contacts">
            {text.departments.map((dept) => (
              <article key={dept.title} className="tile contact">
                <h3>{dept.title}</h3>
                <p>{dept.role}</p>
                <p className="meta">{dept.person}</p>
                <p className="meta">{dept.hours}</p>
                <p className="meta">{dept.ext}</p>
                <div className="contact-row">
                  <a href={`tel:${dept.phone.replaceAll(" ", "")}`}>{dept.phone}</a>
                  <button type="button" className="copy" onClick={() => copyValue(dept.phone)}>
                    {text.copy}
                  </button>
                </div>
                <div className="contact-row">
                  <a href={`mailto:${dept.email}`}>{dept.email}</a>
                  <button type="button" className="copy" onClick={() => copyValue(dept.email)}>
                    {text.copy}
                  </button>
                </div>
                <button type="button" className="pill ghost" onClick={() => ask(dept.question)}>
                  {text.askTopic}
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">{text.footer}</footer>

      {chatOpen ? null : (
        <button type="button" className="chat-fab" onClick={openChat}>
          {text.ask}
        </button>
      )}

      {chatOpen ? (
        <div className="chat-panel" role="dialog" aria-label={text.ask}>
          <div className="sheet-head">
            <p>{text.ask}</p>
            <button type="button" className="copy" onClick={() => setChatOpen(false)}>
              {text.close}
            </button>
          </div>
          <div className="chat-log" ref={listRef}>
            {turns.length === 0 ? (
              <div className="chips">
                {text.suggestions.map((item) => (
                  <button key={item} type="button" onClick={() => ask(item)}>
                    {item}
                  </button>
                ))}
              </div>
            ) : (
              turns.map((turn, index) => (
                <article key={`${turn.question}-${index}`} className="entry">
                  <p className="asked">{turn.question}</p>
                  <div className="ruling">
                    <p>{turn.pending ? text.sending : turn.answer}</p>
                  </div>
                  {turn.sources?.length ? (
                    <aside className="margin">
                      <p className="margin-label">{text.sources}</p>
                      {turn.sources.map((source) => {
                        const href = driveHref(source);
                        return (
                          <p key={source.id} className="source-line">
                            <button type="button" className="source-link" onClick={() => setOpenSource(source)}>
                              {source.title}
                            </button>
                            {href ? (
                              <a href={href} target="_blank" rel="noreferrer">
                                {text.openDrive}
                              </a>
                            ) : null}
                          </p>
                        );
                      })}
                    </aside>
                  ) : null}
                </article>
              ))
            )}
          </div>
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              ask();
            }}
          >
            <label className="sr" htmlFor="ask">
              {text.ask}
            </label>
            <textarea
              id="ask"
              rows={2}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={text.placeholder}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  ask();
                }
              }}
            />
            <button className="pill primary" type="submit" disabled={busy || !question.trim()}>
              {busy ? text.sending : text.send}
            </button>
          </form>
        </div>
      ) : null}

      {uploadOpen ? (
        <div className="sheet" role="dialog" aria-modal="true">
          <form className="sheet-card upload" onSubmit={onUpload}>
            <div className="sheet-head">
              <p>{text.uploadTitleLong}</p>
              <button type="button" className="copy" onClick={() => setUploadOpen(false)}>
                {text.close}
              </button>
            </div>
            <p>{text.uploadHint}</p>
            {uploadNotice ? <p className="notice-line sheet-notice">{uploadNotice}</p> : null}
            <label>
              {text.uploadTitle}
              <input
                value={upload.title}
                onChange={(event) => setUpload({ ...upload, title: event.target.value })}
              />
            </label>
            <label>
              {text.uploadCategory}
              <select
                value={upload.category}
                onChange={(event) => setUpload({ ...upload, category: event.target.value })}
              >
                {text.cards.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {text.uploadLang}
              <select
                value={upload.locale}
                onChange={(event) => setUpload({ ...upload, locale: event.target.value })}
              >
                {LOCALES.map((code) => (
                  <option key={code} value={code}>
                    {LOCALE_LABEL[code]}
                  </option>
                ))}
              </select>
            </label>
            <label className="file">
              {text.chooseFile}
              <input
                name="file"
                type="file"
                accept=".txt,.md,.pdf,.docx,.xlsx,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                required
              />
            </label>
            <button className="pill primary" type="submit" disabled={busy}>
              {text.uploadTitleLong}
            </button>
            {uploadedDocs.length ? (
              <div className="doc-library">
                <p>{text.libraryTitle}</p>
                <ul>
                  {uploadedDocs.map((doc) => (
                    <li key={doc.id}>
                      <span>{doc.title}</span>
                      <button
                        type="button"
                        className="copy"
                        disabled={busy}
                        onClick={() => onDelete(doc.driveId || doc.id)}
                      >
                        {text.deleteDoc}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </form>
        </div>
      ) : null}

      {preview ? (
        <div className="sheet preview-sheet" role="dialog" aria-modal="true">
          <div className="sheet-card preview-card">
            <div className="sheet-head">
              <p>{preview.title}</p>
              <button type="button" className="copy" onClick={() => setPreview(null)}>
                {text.close}
              </button>
            </div>
            {driveHref(preview) ? (
              <a className="text-btn" href={driveHref(preview)} target="_blank" rel="noreferrer">
                {text.openDrive}
              </a>
            ) : null}
            <pre className="preview-body">{preview.body}</pre>
          </div>
        </div>
      ) : null}

      {openSource ? (
        <div className="sheet preview-sheet" role="dialog" aria-modal="true">
          <div className="sheet-card preview-card">
            <div className="sheet-head">
              <p>{openSource.title}</p>
              <button type="button" className="copy" onClick={() => setOpenSource(null)}>
                {text.close}
              </button>
            </div>
            {driveHref(openSource) ? (
              <a className="text-btn" href={driveHref(openSource)} target="_blank" rel="noreferrer">
                {text.openDrive}
              </a>
            ) : null}
            <pre className="preview-body">{openSource.quote || text.previewEmpty}</pre>
          </div>
        </div>
      ) : null}

      {copied ? <p className="toast">{copied}</p> : null}
    </div>
  );
}
