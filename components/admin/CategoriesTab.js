// components/admin/CategoriesTab.js
import { useEffect, useRef, useState } from "react";
import {
  FaEdit,
  FaTrash,
  FaPlus,
  FaSpinner,
  FaGripVertical,
} from "react-icons/fa";

export const CategoriesTab = ({
  categories,
  products,
  onEdit,
  onDelete,
  onAddNew,
  onReorder,
}) => {
  const [deletingId, setDeletingId] = useState(null);
  const [localCategories, setLocalCategories] = useState(categories);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Drag state
  const dragIndex = useRef(null);
  const [draggingId, setDraggingId] = useState(null);

  // Keep local list in sync when parent reloads categories.
  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  const isDirty =
    localCategories.map((c) => c.id).join(",") !==
    categories.map((c) => c.id).join(",");

  const handleDelete = async (categoryId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this category? This action cannot be undone."
      )
    ) {
      return;
    }
    setDeletingId(categoryId);
    try {
      await onDelete(categoryId);
    } catch (error) {
      console.error("Delete failed:", error);
    } finally {
      setDeletingId(null);
    }
  };

  // --- Native HTML5 drag and drop ---------------------------------------
  const handleDragStart = (e, index) => {
    dragIndex.current = index;
    setDraggingId(localCategories[index].id);
    e.dataTransfer.effectAllowed = "move";
    // Some browsers need data set for drag to initiate.
    try {
      e.dataTransfer.setData("text/plain", String(index));
    } catch (_) {}
  };

  const handleDragEnter = (index) => {
    const from = dragIndex.current;
    if (from === null || from === index) return;
    setLocalCategories((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(index, 0, moved);
      return next;
    });
    dragIndex.current = index;
  };

  const handleDragEnd = () => {
    dragIndex.current = null;
    setDraggingId(null);
  };

  const persistOrder = async () => {
    if (!isDirty) return;
    const orderedIds = localCategories.map((c) => c.id);
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/categories/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save new order");
      }
      setFeedback({ type: "success", message: "Order saved" });
      if (onReorder) await onReorder();
    } catch (error) {
      console.error("Reorder failed:", error);
      setFeedback({
        type: "error",
        message: error.message || "Failed to save order",
      });
      setLocalCategories(categories); // roll back
    } finally {
      setSaving(false);
    }
  };

  const resetOrder = () => {
    setLocalCategories(categories);
    setFeedback(null);
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-indigo-800">
          Categories Management
        </h2>
        <button
          onClick={onAddNew}
          className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 transition duration-200 flex items-center"
        >
          <FaPlus className="mr-2" /> Add New Category
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="text-sm text-gray-600">
          Drag a row by its handle{" "}
          <FaGripVertical className="inline text-gray-400" /> to reorder.
          Products on the storefront follow this arrangement.
        </p>
        {saving && (
          <span className="text-sm text-indigo-600 flex items-center gap-2">
            <FaSpinner className="animate-spin" /> Saving…
          </span>
        )}
        {feedback && (
          <span
            className={`text-sm ${
              feedback.type === "success" ? "text-green-600" : "text-red-600"
            }`}
          >
            {feedback.message}
          </span>
        )}
      </div>

      <div
        className="flex flex-col gap-3 max-w-3xl"
        onDragOver={(e) => e.preventDefault()}
      >
        {localCategories.map((category, index) => {
          const productCount = products.filter(
            (p) => (p.categoryId ?? p.category_id) === category.id
          ).length;
          const isDragging = draggingId === category.id;

          return (
            <div
              key={category.id}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragEnter={() => handleDragEnter(index)}
              onDragOver={(e) => e.preventDefault()}
              onDragEnd={handleDragEnd}
              onDrop={(e) => e.preventDefault()}
              className={`bg-white border rounded-lg shadow-sm transition-shadow ${
                isDragging
                  ? "border-indigo-400 ring-2 ring-indigo-300 opacity-60"
                  : "border-gray-200"
              }`}
            >
              <div className="flex items-center gap-3 p-3">
                {/* Drag handle */}
                <span
                  className="shrink-0 px-2 py-3 text-gray-400 cursor-grab active:cursor-grabbing"
                  title="Drag to reorder"
                  aria-label={`Drag ${category.name} to reorder`}
                >
                  <FaGripVertical />
                </span>

                {/* Thumbnail */}
                <div className="shrink-0 w-16 h-16 rounded-md overflow-hidden bg-gray-100">
                  {category.imageUrl ? (
                    <img
                      src={category.imageUrl}
                      alt={category.name}
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                      No Image
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-indigo-800 truncate">
                    {category.name}
                  </h3>
                  {category.description && (
                    <p className="text-sm text-gray-600 truncate">
                      {category.description}
                    </p>
                  )}
                  <p className="text-xs text-gray-400 truncate">
                    Slug: {category.slug}
                  </p>
                </div>

                {/* Product count */}
                <div className="shrink-0 text-center px-3">
                  <p className="text-xl font-bold text-indigo-600 leading-none">
                    {productCount}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1">products</p>
                </div>

                {/* Actions */}
                <div className="shrink-0 flex items-center gap-2">
                  <button
                    onClick={() => onEdit(category)}
                    className="bg-blue-500 text-white p-2 rounded hover:bg-blue-600 transition duration-200"
                    title="Edit Category"
                  >
                    <FaEdit />
                  </button>
                  <button
                    onClick={() => handleDelete(category.id)}
                    disabled={deletingId === category.id}
                    className={`text-white p-2 rounded transition duration-200 ${
                      deletingId === category.id
                        ? "bg-gray-400 cursor-not-allowed"
                        : "bg-red-500 hover:bg-red-600"
                    }`}
                    title="Delete Category"
                  >
                    {deletingId === category.id ? (
                      <FaSpinner className="animate-spin" />
                    ) : (
                      <FaTrash />
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Save bar */}
      {isDirty && (
        <div className="sticky bottom-4 mt-6 max-w-3xl">
          <div className="flex justify-end items-center gap-3 bg-white border border-gray-200 shadow-lg rounded-lg p-3">
            <span className="text-sm text-gray-600 mr-auto">
              You changed the order.
            </span>
            <button
              onClick={resetOrder}
              disabled={saving}
              className="px-4 py-2 rounded border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Reset
            </button>
            <button
              onClick={persistOrder}
              disabled={saving}
              className={`px-4 py-2 rounded text-white flex items-center gap-2 ${
                saving
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              {saving ? <FaSpinner className="animate-spin" /> : null}
              Save new order
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
