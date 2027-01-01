import { randomBytes } from "node:crypto";
import { Cart } from "../models/cart.js";
import { Order } from "../models/order.js";

const DEMO_PAYMENT_METHODS = new Set([
  "UPI",
  "Credit or debit card",
  "Net banking",
  "Cash on delivery",
]);

export const createDemoOrder = async (req, res) => {
  try {
    const { paymentMethod, expectedPrices } = req.body;

    if (!DEMO_PAYMENT_METHODS.has(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid payment method",
      });
    }

    const requiredCustomerFields = [
      req.user.firstName,
      req.user.lastName,
      req.user.address,
      req.user.city,
      req.user.zipCode,
      req.user.phoneNo,
    ];
    if (requiredCustomerFields.some((value) => !value?.trim())) {
      return res.status(400).json({
        success: false,
        message: "Add your full name, phone number, street address, city, and postal code before placing an order",
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    const originalProductIds = (cart?.items || []).map((item) =>
      item.productId?.toString(),
    );

    if (cart) {
      await cart.populate("items.productId");
    }

    const unavailableItems = (cart?.items || [])
      .map((item, index) => ({ item, productId: originalProductIds[index] }))
      .filter(({ item }) => !item.productId)
      .map(({ item, productId }) => ({
        productId,
        quantity: item.quantity,
      }));

    if (unavailableItems.length > 0) {
      return res.status(400).json({
        success: false,
        code: "PRODUCT_UNAVAILABLE",
        message: "One or more products in your cart are no longer available.",
        unavailableItems,
      });
    }

    const items = cart?.items || [];

    if (!items.length) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty",
      });
    }

    if (
      !Array.isArray(expectedPrices) ||
      expectedPrices.some(
        (item) =>
          !item ||
          typeof item.productId !== "string" ||
          typeof item.price !== "number" ||
          !Number.isFinite(item.price),
      )
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_EXPECTED_PRICES",
        message: "Current product prices are required to place this order",
      });
    }

    const expectedPriceByProductId = new Map(
      expectedPrices.map((item) => [String(item.productId), Number(item.price)]),
    );
    const priceChanges = [];

    for (const item of items) {
      const product = item.productId;
      const productId = product._id.toString();
      const expectedPrice = expectedPriceByProductId.get(productId);

      if (!Number.isFinite(expectedPrice)) {
        return res.status(400).json({
          success: false,
          code: "INVALID_EXPECTED_PRICES",
          message: "A current price is missing for a cart product",
        });
      }

      const currentPrice = Number(product.productPrice);
      if (expectedPrice !== currentPrice) {
        priceChanges.push({
          productName: product.productName,
          oldPrice: expectedPrice,
          newPrice: currentPrice,
        });
      }
    }

    if (priceChanges.length > 0) {
      return res.status(409).json({
        success: false,
        code: "PRICE_CHANGED",
        message: "One or more product prices have changed",
        priceChanges,
      });
    }

    const orderItems = items.map((item) => {
      const product = item.productId;
      const unitPrice = Number(product.productPrice);
      const quantity = Number(item.quantity);
      return {
        productId: product._id,
        productName: product.productName,
        productImage: product.productImage?.[0]?.url || "",
        quantity,
        unitPrice,
        lineTotal: unitPrice * quantity,
      };
    });
    const subtotal = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const tax = Math.round(subtotal * 0.18);

    const order = await Order.create({
      user: req.user._id,
      orderNumber: `ORD-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`,
      items: orderItems,
      shippingAddress: {
        name: [req.user.firstName, req.user.lastName].filter(Boolean).join(" "),
        email: req.user.email,
        phoneNo: req.user.phoneNo || "",
        address: req.user.address || "",
        city: req.user.city || "",
        zipCode: req.user.zipCode || "",
      },
      subtotal,
      tax,
      total: subtotal + tax,
      paymentMethod,
      paymentStatus: "simulated",
      status: "placed",
    });

    cart.items = [];
    cart.totalPrice = 0;
    await cart.save();

    return res.status(201).json({
      success: true,
      message: "Order placed",
      order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Could not place the order",
    });
  }
};

export const getAdminOrders = async (_req, res) => {
  try {
    const orders = await Order.find({})
      .populate("user", "firstName lastName email phoneNo")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, orders });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Could not load orders",
    });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const allowedStatuses = ["placed", "processing", "shipped", "delivered", "cancelled"];
    const { status } = req.body;

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid order status",
      });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.orderId,
      { $set: { status } },
      { new: true, runValidators: true },
    ).populate("user", "firstName lastName email phoneNo");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated",
      order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Could not update order status",
    });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, orders });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Could not load your orders",
    });
  }
};
