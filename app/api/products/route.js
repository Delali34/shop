import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminGuard";

// Resolve incoming restock input into an absolute DateTime or null.
// Accepts either `restock_days` (number, days from now) or `restock_date`
// (ISO string). Returns `undefined` if neither was provided so the caller
// can decide whether to leave the existing value untouched.
function resolveRestockDate(body) {
  const daysRaw = body.restock_days ?? body.restockDays;
  if (daysRaw !== undefined && daysRaw !== null && daysRaw !== "") {
    const days = parseInt(daysRaw, 10);
    if (Number.isNaN(days) || days <= 0) return null;
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
  }
  const dateRaw = body.restock_date ?? body.restockDate;
  if (dateRaw === null) return null;
  if (typeof dateRaw === "string" && dateRaw.length > 0) {
    const parsed = new Date(dateRaw);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  return undefined;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get("category");

    const where = categoryId ? { categoryId: parseInt(categoryId) } : {};

    // Products follow the category arrangement. Inside a category, newest
    // first.  Uncategorized products fall to the end.
    const products = await prisma.product.findMany({
      where,
      include: {
        category: true,
      },
      orderBy: [
        { category: { sortOrder: "asc" } },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json({
      success: true,
      data: products,
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch products" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const guard = await requireAdmin();
    if (guard instanceof NextResponse) return guard;

    const body = await request.json();

    if (!body.name || !body.price) {
      return NextResponse.json(
        { success: false, error: "Name and price are required" },
        { status: 400 }
      );
    }

    const price = parseFloat(body.price);

    if (isNaN(price)) {
      return NextResponse.json(
        { success: false, error: "Invalid price format" },
        { status: 400 }
      );
    }

    const restockDate = resolveRestockDate(body);
    const product = await prisma.product.create({
      data: {
        name: body.name,
        brand: body.brand || "",
        price: price,
        description: body.description || "",
        imageUrl: body.image_url || "",
        categoryId: body.category_id ? parseInt(body.category_id) : null,
        stockQuantity: parseInt(body.stock_quantity) || 0,
        restockDate: restockDate === undefined ? null : restockDate,
      },
      include: {
        category: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: product,
        message: "Product created successfully",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating product:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to create product. Please try again.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const guard = await requireAdmin();
    if (guard instanceof NextResponse) return guard;

    const body = await request.json();

    if (!body.id) {
      return NextResponse.json(
        { success: false, error: "Product ID is required" },
        { status: 400 }
      );
    }

    const price = parseFloat(body.price);

    if (isNaN(price)) {
      return NextResponse.json(
        { success: false, error: "Invalid price format" },
        { status: 400 }
      );
    }

    // Check if product exists first
    const existingProduct = await prisma.product.findUnique({
      where: { id: parseInt(body.id) },
    });

    if (!existingProduct) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 }
      );
    }

    // Only overwrite the image when a new URL is explicitly provided.
    // Empty string / undefined => keep existing image.
    const incomingImage = body.image_url ?? body.imageUrl;
    const updateData = {
      name: body.name,
      brand: body.brand || "",
      price: price,
      description: body.description || "",
      categoryId:
        (body.category_id ?? body.categoryId)
          ? parseInt(body.category_id ?? body.categoryId)
          : null,
      stockQuantity:
        parseInt(body.stock_quantity ?? body.stockQuantity) || 0,
    };
    if (typeof incomingImage === "string" && incomingImage.length > 0) {
      updateData.imageUrl = incomingImage;
    }

    const resolvedRestock = resolveRestockDate(body);
    if (resolvedRestock !== undefined) {
      updateData.restockDate = resolvedRestock;
    }

    const product = await prisma.product.update({
      where: { id: parseInt(body.id) },
      data: updateData,
      include: {
        category: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: product,
      message: "Product updated successfully",
    });
  } catch (error) {
    console.error("Error updating product:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update product. Please try again.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  const guard = await requireAdmin();
  if (guard instanceof NextResponse) return guard;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json(
      { success: false, error: "Product ID is required" },
      { status: 400 }
    );
  }

  try {
    // Begin transaction
    const result = await prisma.$transaction(async (prisma) => {
      // First check if product exists
      const product = await prisma.product.findUnique({
        where: { id: parseInt(id) },
        include: {
          orderItems: true,
        },
      });

      if (!product) {
        throw new Error("Product not found");
      }

      // Delete related order items first
      if (product.orderItems.length > 0) {
        await prisma.orderItem.deleteMany({
          where: {
            productId: parseInt(id),
          },
        });
      }

      // Then delete the product
      const deletedProduct = await prisma.product.delete({
        where: { id: parseInt(id) },
      });

      return deletedProduct;
    });

    return NextResponse.json({
      success: true,
      message: "Product and related items deleted successfully",
      data: result,
    });
  } catch (error) {
    console.error("Error deleting product:", error);

    if (error.message === "Product not found") {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 }
      );
    }

    // Handle foreign key constraint errors
    if (error.code === "P2003") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Cannot delete product as it is referenced in orders. Please delete related orders first.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete product. Please try again.",
      },
      { status: 500 }
    );
  }
}
