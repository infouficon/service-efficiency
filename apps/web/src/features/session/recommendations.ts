import { api } from '../../services/api';

export interface RecommendationVariant {
  skuCode: string;
  name: string;
  price: number;
}

export interface RecommendationItem {
  id: string;
  category: string;
  brand: string;
  skuCode: string;
  name: string;
  price: number;
  accessoryCategory?: string;
  variants: RecommendationVariant[];
}

export type AdditionalEcosystemItem = RecommendationItem;

export type AdditionalItemStatus =
  | 'NONE'
  | 'RECOMMENDED'
  | 'INTERESTED'
  | 'OWNED'
  | 'OLD_MODEL';

export interface ProductRecommendations {
  /** false when Floor Assist is off or did not answer (D216). */
  available: boolean;
  groups: { productName: string; cards: RecommendationItem[] }[];
  additional: AdditionalEcosystemItem[];
}

/**
 * D216: Step 3 cards come from Floor Assist v2 through our API. The server reads the products and the customer's
 * devices from the session itself; there is no mock data here.
 */
export function fetchProductRecommendationsApi(
  sessionId: string,
): Promise<ProductRecommendations> {
  return api<ProductRecommendations>(
    `/sessions/${encodeURIComponent(sessionId)}/recommendations`,
  );
}
