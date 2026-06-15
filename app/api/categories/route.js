import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminGuard";

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      include: {
        _count: {
          select: {
            products: true,
          },
        },
      },
      orderBy: [
        { sortOrder: "asc" },
        { createdAt: "asc" }, // tie-breaker so pre-reorder rows stay stable
      ],
    });

    const categoriesWithCount = categories.map((category) => ({
      ...category,
      product_count: category._count.products,
      _count: undefined,
    }));

    return NextResponse.json({ success: true, data: categoriesWithCount });
  } catch (error) {
    console.error("Database error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const guard = await requireAdmin();
    if (guard instanceof NextResponse) return guard;

    const body = await request.json();
    const { name, description, slug } = body;
    const image_url = body.image_url ?? body.imageUrl;

    if (!name || !slug) {
      return NextResponse.json(
        { success: false, error: "Name and slug are required" },
        { status: 400 }
      );
    }

    const existingCategory = await prisma.category.findUnique({
      where: { slug },
    });

    if (existingCategory) {
      return NextResponse.json(
        { success: false, error: "Slug already exists" },
        { status: 400 }
      );
    }

    // Append new categories to the end of the existing order.
    const maxOrder = await prisma.category.aggregate({
      _max: { sortOrder: true },
    });
    const nextSortOrder = (maxOrder._max.sortOrder ?? -10) + 10;

    const category = await prisma.category.create({
      data: {
        name,
        description,
        slug,
        imageUrl: image_url,
        sortOrder: nextSortOrder,
        createdAt: new Date(), // Explicitly set creation time
      },
    });

    return NextResponse.json(
      { success: true, data: category },
      { status: 201 }
    );
  } catch (error) {
    console.error("Database error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
