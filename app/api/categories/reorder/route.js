// app/api/categories/reorder/route.js
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminGuard";

// PUT /api/categories/reorder
// Body: { orderedIds: number[] }
// Updates each category's sortOrder to its index in the array.
export async function PUT(request) {
  try {
    const guard = await requireAdmin();
    if (guard instanceof NextResponse) return guard;

    const body = await request.json();
    const ids = body?.orderedIds;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { success: false, error: "orderedIds must be a non-empty array" },
        { status: 400 }
      );
    }

    const parsed = ids
      .map((id) => parseInt(id, 10))
      .filter((id) => !Number.isNaN(id));
    if (parsed.length !== ids.length) {
      return NextResponse.json(
        { success: false, error: "orderedIds must contain only numeric ids" },
        { status: 400 }
      );
    }

    // Step the sort order by 10s so future single inserts can fit between
    // without a full rewrite.
    await prisma.$transaction(
      parsed.map((id, index) =>
        prisma.category.update({
          where: { id },
          data: { sortOrder: index * 10 },
        })
      )
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error reordering categories:", error);
    return NextResponse.json(
      { success: false, error: "Failed to reorder categories" },
      { status: 500 }
    );
  }
}
