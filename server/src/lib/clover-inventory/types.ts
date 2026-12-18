/** One item in the shop's Clover inventory. quantity is null when Clover is not counting stock for the item. */
export interface CloverItem {
  id: string;
  name: string;
  code: string | null;
  sku: string | null;
  quantity: number | null;
}

/** The only things the website asks of Clover. A fake one is used in tests. */
export interface InventoryClient {
  listItems(): Promise<CloverItem[]>;
  getQuantity(itemId: string): Promise<number | null>;
  setQuantity(itemId: string, quantity: number): Promise<void>;
}

export class CloverNotConnectedError extends Error {
  constructor(message = "Clover is not connected.") {
    super(message);
    this.name = "CloverNotConnectedError";
  }
}
