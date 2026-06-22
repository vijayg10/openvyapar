import React, { createContext, useContext, useReducer, useCallback, type ReactNode } from 'react';

export interface CartItem {
  productId: string;
  variantId: string | null;
  name: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
}

interface CartState {
  items: CartItem[];
  customerId: string | null;
  discount: number;
}

interface CartContextType extends CartState {
  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void;
  removeItem: (productId: string, variantId: string | null) => void;
  updateQuantity: (productId: string, variantId: string | null, quantity: number) => void;
  setCustomer: (customerId: string | null) => void;
  setDiscount: (discount: number) => void;
  clearCart: () => void;
  subtotal: number;
  taxTotal: number;
  total: number;
  itemCount: number;
}

type CartAction =
  | { type: 'ADD_ITEM'; payload: CartItem }
  | { type: 'REMOVE_ITEM'; payload: { productId: string; variantId: string | null } }
  | { type: 'UPDATE_QUANTITY'; payload: { productId: string; variantId: string | null; quantity: number } }
  | { type: 'SET_CUSTOMER'; payload: string | null }
  | { type: 'SET_DISCOUNT'; payload: number }
  | { type: 'CLEAR_CART' };

const initialState: CartState = {
  items: [],
  customerId: null,
  discount: 0,
};

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const idx = state.items.findIndex(
        (i) => i.productId === action.payload.productId && i.variantId === action.payload.variantId,
      );
      if (idx >= 0) {
        const items = [...state.items];
        items[idx] = { ...items[idx], quantity: items[idx].quantity + action.payload.quantity };
        return { ...state, items };
      }
      return { ...state, items: [...state.items, action.payload] };
    }
    case 'REMOVE_ITEM':
      return {
        ...state,
        items: state.items.filter(
          (i) => !(i.productId === action.payload.productId && i.variantId === action.payload.variantId),
        ),
      };
    case 'UPDATE_QUANTITY': {
      if (action.payload.quantity <= 0) {
        return {
          ...state,
          items: state.items.filter(
            (i) => !(i.productId === action.payload.productId && i.variantId === action.payload.variantId),
          ),
        };
      }
      return {
        ...state,
        items: state.items.map((i) =>
          i.productId === action.payload.productId && i.variantId === action.payload.variantId
            ? { ...i, quantity: action.payload.quantity }
            : i,
        ),
      };
    }
    case 'SET_CUSTOMER':
      return { ...state, customerId: action.payload };
    case 'SET_DISCOUNT':
      return { ...state, discount: action.payload };
    case 'CLEAR_CART':
      return { ...initialState };
    default:
      return state;
  }
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialState);

  const addItem = useCallback(
    (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => {
      dispatch({ type: 'ADD_ITEM', payload: { ...item, quantity: item.quantity ?? 1 } });
    },
    [],
  );

  const removeItem = useCallback((productId: string, variantId: string | null) => {
    dispatch({ type: 'REMOVE_ITEM', payload: { productId, variantId } });
  }, []);

  const updateQuantity = useCallback((productId: string, variantId: string | null, quantity: number) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { productId, variantId, quantity } });
  }, []);

  const setCustomer = useCallback((customerId: string | null) => {
    dispatch({ type: 'SET_CUSTOMER', payload: customerId });
  }, []);

  const setDiscount = useCallback((discount: number) => {
    dispatch({ type: 'SET_DISCOUNT', payload: discount });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR_CART' });
  }, []);

  const subtotal = state.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const taxTotal = state.items.reduce((sum, i) => sum + i.unitPrice * i.quantity * (i.taxRate / 100), 0);
  const total = subtotal + taxTotal - state.discount;
  const itemCount = state.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        ...state,
        addItem,
        removeItem,
        updateQuantity,
        setCustomer,
        setDiscount,
        clearCart,
        subtotal,
        taxTotal,
        total,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export default CartContext;
