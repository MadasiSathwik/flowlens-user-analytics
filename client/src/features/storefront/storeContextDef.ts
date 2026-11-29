import { createContext, useContext } from 'react';
import type { StoreProduct } from '@/features/storefront/products';

export interface CartItem {
  product: StoreProduct;
  quantity: number;
}

export interface StoreContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  addToCart: (product: StoreProduct, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
}

export const StoreContext = createContext<StoreContextValue | null>(null);

export function useStoreCart(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStoreCart must be used within a StoreProvider');
  }
  return ctx;
}

