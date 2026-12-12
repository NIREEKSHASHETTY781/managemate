
"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

import {
  getCMSContent,
  createCMSContent,
  updateCMSContent,
  deleteCMSContent,
  type CMSContent,
} from "@/lib/cmsService";

import {
  getCMSMedia,
  uploadCMSMedia,
  deleteCMSMedia,
  type CMSMedia,
} from "./cmsMediaService";
type Tab = "Overview" | "Pages" | "Blogs" | "Media";

export default function CMSPage() {
  const router = useRouter();

  const [tab, setTab] = useState<Tab>("Overview");

  const [items, setItems] = useState<CMSContent[]>([]);
  const [media, setMedia] = useState<CMSMedia[]>([]);

  const [loading, setLoading] = useState(true);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [message, setMessage] = useState("");

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [contentType, setContentType] = useState<"Page" | "Blog">("Page");

  useEffect(() => {
    async function initializeCMS() {
      try {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
          router.replace("/login");
          return;
        }

        const cmsData = await getCMSContent();
        setItems(cmsData);
      } catch (error) {
        console.error("CMS loading error:", error);
        setMessage(
          error instanceof Error
            ? error.message
            : "Unable to load CMS content."
        );
      } finally {
        setLoading(false);
      }
    }

    initializeCMS();
  }, [router]);

  async function loadMedia() {
    setMediaLoading(true);
    setMessage("");

    try {
      const mediaData = await getCMSMedia();
      setMedia(mediaData);
    } catch (error) {
      console.error("Media loading error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to load media."
      );
    } finally {
      setMediaLoading(false);
    }
  }

  function resetForm() {
    setTitle("");
    setSlug("");
    setDescription("");
    setContent("");
    setContentType("Page");
    setEditingId(null);
    setShowForm(false);
  }

  function handleTitleChange(value: string) {
    setTitle(value);

    setSlug(
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!title.trim() || !slug.trim() || !content.trim()) {
      setMessage("Please fill in all required fields.");
      return;
    }

    const duplicate = items.some(
      (item) => item.slug === slug && item.id !== editingId
    );

    if (duplicate) {
      setMessage("This URL slug already exists. Please choose another.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      if (editingId) {
        const updated = await updateCMSContent(editingId, {
          title: title.trim(),
          slug: slug.trim(),
          description: description.trim(),
          content: content.trim(),
        });

        setItems((current) =>
          current.map((item) =>
            item.id === editingId ? updated : item
          )
        );

        setMessage("Content updated successfully!");
      } else {
        const created = await createCMSContent({
          title: title.trim(),
          slug: slug.trim(),
          description: description.trim(),
          content: content.trim(),
          type: contentType,
          status: "Draft",
        });

        setItems((current) => [created, ...current]);
        setMessage("Content saved as draft successfully!");
      }

      resetForm();
    } catch (error) {
      console.error("CMS save error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to save content."
      );
    } finally {
      setSaving(false);
    }
  }

  function editItem(item: CMSContent) {
    setEditingId(item.id);
    setTitle(item.title);
    setSlug(item.slug);
    setDescription(item.description || "");
    setContent(item.content || "");
    setContentType(item.type);
    setShowForm(true);
    setMessage("");
  }

  async function deleteItem(id: string) {
    if (!window.confirm("Are you sure you want to delete this content?")) {
      return;
    }

    setMessage("");

    try {
      await deleteCMSContent(id);

      setItems((current) =>
        current.filter((item) => item.id !== id)
      );

      setMessage("Content deleted successfully!");
    } catch (error) {
      console.error("CMS delete error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to delete content."
      );
    }
  }

  async function togglePublish(item: CMSContent) {
    const newStatus =
      item.status === "Published" ? "Draft" : "Published";

    setMessage("");

    try {
      const updated = await updateCMSContent(item.id, {
        status: newStatus,
      });

      setItems((current) =>
        current.map((existing) =>
          existing.id === item.id ? updated : existing
        )
      );

      setMessage(
        newStatus === "Published"
          ? "Content published successfully!"
          : "Content moved back to drafts."
      );
    } catch (error) {
      console.error("CMS publishing error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update publishing status."
      );
    }
  }

  async function handleMediaUpload(
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    setUploading(true);
    setMessage("");

    try {
      await uploadCMSMedia(file);
      await loadMedia();
      setMessage("Image uploaded successfully!");
    } catch (error) {
      console.error("Media upload error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to upload image."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleMediaDelete(path: string) {
    if (!window.confirm("Are you sure you want to delete this image?")) {
      return;
    }

    setMessage("");

    try {
      await deleteCMSMedia(path);

      setMedia((current) =>
        current.filter((file) => file.path !== path)
      );

      setMessage("Image deleted successfully!");
    } catch (error) {
      console.error("Media delete error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to delete image."
      );
    }
  }

  async function copyImageURL(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Image URL copied!");
    } catch {
      setMessage("Unable to copy URL. Please copy it manually.");
    }
  }

  function changeTab(nextTab: Tab) {
    setTab(nextTab);
    setMessage("");
    resetForm();

    if (nextTab === "Media") {
      loadMedia();
    }
  }

  const pages = items.filter((item) => item.type === "Page");
  const blogs = items.filter((item) => item.type === "Blog");
  const published = items.filter(
    (item) => item.status === "Published"
  );
  const drafts = items.filter(
    (item) => item.status === "Draft"
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-slate-500">Loading CMS...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-white px-6 py-5">
        <div>
          <h1 className="text-2xl font-bold text-indigo-600">
            ManageMate CMS
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your business website content.
          </p>
        </div>

        <button
          onClick={() => router.push("/")}
          className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          ← Back to Dashboard
        </button>
      </header>

      <main className="mx-auto max-w-7xl p-5 md:p-8">
        <div className="mb-7 flex flex-wrap gap-2">
          {(["Overview", "Pages", "Blogs", "Media"] as Tab[]).map(
            (item) => (
              <button
                key={item}
                onClick={() => changeTab(item)}
                className={`rounded-lg px-5 py-3 text-sm font-semibold ${
                  tab === item
                    ? "bg-indigo-600 text-white"
                    : "border bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item}
              </button>
            )
          )}
        </div>

        {message && (
          <div className="mb-5 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-700">
            {message}
          </div>
        )}

        {tab === "Overview" && (
          <>
            <div className="mb-8">
              <h2 className="text-2xl font-bold">
                Website Overview
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Your content management summary.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Total Content",
                  value: items.length,
                  icon: "📄",
                },
                {
                  label: "Website Pages",
                  value: pages.length,
                  icon: "🌐",
                },
                {
                  label: "Blog Posts",
                  value: blogs.length,
                  icon: "✍️",
                },
                {
                  label: "Published",
                  value: published.length,
                  icon: "🚀",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border bg-white p-6 shadow-sm"
                >
                  <div className="flex justify-between">
                    <p className="text-sm text-slate-500">
                      {stat.label}
                    </p>
                    <span className="text-2xl">{stat.icon}</span>
                  </div>

                  <h3 className="mt-4 text-3xl font-bold">
                    {stat.value}
                  </h3>
                </div>
              ))}
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border bg-white p-6">
                <h3 className="text-lg font-bold">
                  Content Status
                </h3>

                <div className="mt-5 flex justify-between">
                  <span className="text-slate-500">Published</span>
                  <span className="font-bold text-emerald-600">
                    {published.length}
                  </span>
                </div>

                <div className="mt-3 h-3 rounded-full bg-slate-100">
                  <div
                    className="h-3 rounded-full bg-emerald-500"
                    style={{
                      width: `${
                        items.length
                          ? (published.length / items.length) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <div className="mt-5 flex justify-between">
                  <span className="text-slate-500">Drafts</span>
                  <span className="font-bold text-amber-600">
                    {drafts.length}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border bg-white p-6">
                <h3 className="text-lg font-bold">Quick Actions</h3>

                <div className="mt-5 space-y-3">
                  <button
                    onClick={() => {
                      setTab("Pages");
                      setContentType("Page");
                      setShowForm(true);
                    }}
                    className="w-full rounded-lg bg-indigo-600 p-3 font-semibold text-white hover:bg-indigo-700"
                  >
                    + Create Website Page
                  </button>

                  <button
                    onClick={() => {
                      setTab("Blogs");
                      setContentType("Blog");
                      setShowForm(true);
                    }}
                    className="w-full rounded-lg border p-3 font-semibold hover:bg-slate-50"
                  >
                    + Write Blog Post
                  </button>

                  <button
                    onClick={() => changeTab("Media")}
                    className="w-full rounded-lg border p-3 font-semibold hover:bg-slate-50"
                  >
                    Open Media Library
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {(tab === "Pages" || tab === "Blogs") && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">
                  {tab === "Pages"
                    ? "Website Pages"
                    : "Blog Management"}
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  {tab === "Pages"
                    ? "Create and manage your business website pages."
                    : "Write, edit and manage your business blog posts."}
                </p>
              </div>

              <button
                onClick={() => {
                  resetForm();
                  setContentType(
                    tab === "Pages" ? "Page" : "Blog"
                  );
                  setShowForm(true);
                }}
                className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
              >
                + Create {tab === "Pages" ? "Page" : "Blog"}
              </button>
            </div>

            {showForm && (
              <form
                onSubmit={handleSubmit}
                className="mt-7 space-y-5 rounded-2xl border bg-white p-6 shadow-sm"
              >
                <h3 className="text-xl font-bold">
                  {editingId ? "Edit Content" : "Create New Content"}
                </h3>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Content Type
                  </label>

                  <select
                    value={contentType}
                    onChange={(e) =>
                      setContentType(
                        e.target.value as "Page" | "Blog"
                      )
                    }
                    disabled={!!editingId}
                    className="w-full rounded-lg border p-3"
                  >
                    <option value="Page">Website Page</option>
                    <option value="Blog">Blog Post</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Title *
                  </label>

                  <input
                    value={title}
                    onChange={(e) =>
                      handleTitleChange(e.target.value)
                    }
                    placeholder="Enter content title"
                    required
                    className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    URL Slug *
                  </label>

                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="about-us"
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                  />

                  <p className="mt-1 text-xs text-slate-400">
                    URL identifier: {slug || "your-page"}
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Short Description
                  </label>

                  <textarea
                    value={description}
                    onChange={(e) =>
                      setDescription(e.target.value)
                    }
                    rows={2}
                    placeholder="Enter a short description..."
                    className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Content *
                  </label>

                  <textarea
                    value={content}
                    onChange={(e) =>
                      setContent(e.target.value)
                    }
                    rows={9}
                    required
                    placeholder="Write your page or blog content here..."
                    className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Save Changes"
                        : "Save as Draft"}
                  </button>

                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={saving}
                    className="rounded-lg border px-6 py-3 font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="mt-7 overflow-x-auto rounded-2xl border bg-white shadow-sm">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-4">Title</th>
                    <th className="p-4">Slug</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {items
                    .filter((item) =>
                      tab === "Pages"
                        ? item.type === "Page"
                        : item.type === "Blog"
                    )
                    .map((item) => (
                      <tr key={item.id} className="border-t">
                        <td className="p-4 font-semibold">
                          {item.title}
                        </td>

                        <td className="p-4 text-slate-500">
                          /{item.slug}
                        </td>

                        <td className="p-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              item.status === "Published"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>

                        <td className="p-4">
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => editItem(item)}
                              className="rounded border px-3 py-1 hover:bg-slate-50"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => togglePublish(item)}
                              className="rounded border px-3 py-1 hover:bg-slate-50"
                            >
                              {item.status === "Published"
                                ? "Unpublish"
                                : "Publish"}
                            </button>

                            <button
                              onClick={() => deleteItem(item.id)}
                              className="rounded border border-red-200 px-3 py-1 text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

              {items.filter((item) =>
                tab === "Pages"
                  ? item.type === "Page"
                  : item.type === "Blog"
              ).length === 0 && (
                <p className="p-10 text-center text-slate-500">
                  No {tab.toLowerCase()} created yet. Click the
                  button above to get started.
                </p>
              )}
            </div>
          </>
        )}

        {tab === "Media" && (
          <section>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">
                  Media Library
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Upload and manage images for your business website.
                </p>
              </div>

              <label className="cursor-pointer rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700">
                {uploading ? "Uploading..." : "+ Upload Image"}

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleMediaUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>

            <div className="mt-7 rounded-2xl border bg-white p-6">
              <div className="mb-5 flex items-center justify-between">
                <h3 className="font-bold">
                  Your Images ({media.length})
                </h3>

                <button
                  onClick={loadMedia}
                  disabled={mediaLoading}
                  className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  {mediaLoading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {mediaLoading ? (
                <p className="py-10 text-center text-slate-500">
                  Loading images...
                </p>
              ) : media.length === 0 ? (
                <div className="rounded-xl border border-dashed p-12 text-center">
                  <div className="text-4xl">🖼️</div>

                  <h3 className="mt-4 font-semibold">
                    No images uploaded yet
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Upload an image to start building your media library.
                  </p>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {media.map((file) => (
                    <div
                      key={file.path}
                      className="overflow-hidden rounded-xl border bg-white"
                    >
                      <div className="flex h-44 items-center justify-center bg-slate-100">
                        <img
                          src={file.publicUrl}
                          alt={file.name}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="p-4">
                        <p
                          className="truncate text-sm font-semibold"
                          title={file.name}
                        >
                          {file.name}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {file.size
                            ? `${(file.size / 1024).toFixed(1)} KB`
                            : "Image"}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            onClick={() =>
                              copyImageURL(file.publicUrl)
                            }
                            className="flex-1 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                          >
                            Copy URL
                          </button>

                          <button
                            onClick={() =>
                              handleMediaDelete(file.path)
                            }
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
