import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { CustomerPurchaseItem } from '../../services/sessionApi';
import { maskDisplayPhone } from '../../utils/phone';

export interface CustomerPurchaseHistoryCardProps {
  phone: string;
  items: CustomerPurchaseItem[];
  defaultExpanded?: boolean;
}

/**
 * D202: Displays previous customer purchases upon phone lookup in Step 2.
 * Matches design specification while honoring the web system theme.
 */
export function CustomerPurchaseHistoryCard({
  phone,
  items,
  defaultExpanded = true,
}: CustomerPurchaseHistoryCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!items || items.length === 0) {
    return null;
  }

  const maskedPhone = maskDisplayPhone(phone);

  return (
    <div
      style={{
        marginTop: '12px',
        background: '#ffffff',
        border: '1px solid var(--border-color, #e2e8f0)',
        borderRadius: '14px',
        padding: '14px 16px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
      }}
    >
      {/* Top Header: Masked Phone & Found Badge */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          cursor: 'pointer',
          userSelect: 'none',
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <span
          style={{
            fontSize: '16px',
            fontWeight: 600,
            color: 'var(--text-primary, #0f172a)',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {maskedPhone}
        </span>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'var(--primary-subtle, #e8f7f6)',
              color: 'var(--primary-dark, #0d3b39)',
              border: '1px solid rgba(10, 186, 181, 0.25)',
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            <Check size={14} strokeWidth={2.5} style={{ color: 'var(--primary, #0abab5)' }} />
            พบประวัติลูกค้า
          </span>
          <button
            type="button"
            aria-label={expanded ? 'ย่อประวัติการซื้อ' : 'ขยายประวัติการซื้อ'}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '4px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              color: '#64748b',
              flexShrink: 0,
            }}
          >
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>

      {/* Subheader: Item count */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: '10px',
          paddingBottom: expanded ? '8px' : '0',
          borderBottom: expanded ? '1px solid var(--border-color, #f1f5f9)' : 'none',
        }}
      >
        <span style={{ fontSize: '13.5px', color: '#64748b', fontWeight: 500 }}>
          สินค้าที่เคยซื้อ
        </span>
        <span
          style={{
            fontSize: '13.5px',
            color: '#64748b',
            fontWeight: 500,
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {items.length} รายการ
        </span>
      </div>

      {/* Purchased Items List */}
      {expanded && (
        <div
          style={{
            maxHeight: '360px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {items.map((item, index) => (
            <div
              key={item.id ? `${item.id}-${index}` : `${item.title}-${index}`}
              style={{
                padding: '12px 0',
                borderBottom:
                  index < items.length - 1
                    ? '1px solid var(--border-color, #f1f5f9)'
                    : 'none',
              }}
            >
              {/* Item Top Row: Category & Purchase Date */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '2px',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 500 }}>
                  {item.category}
                </span>
                <span
                  style={{
                    fontSize: '12.5px',
                    color: '#64748b',
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {item.purchasedDateText}
                </span>
              </div>

              {/* Item Title */}
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: 700,
                  color: 'var(--text-primary, #0f172a)',
                  margin: '2px 0',
                }}
              >
                {item.title}
              </div>

              {/* Item Subtitle (Brand · Compatibility) */}
              {item.subtitle && (
                <div style={{ fontSize: '13px', color: '#64748b' }}>
                  {item.subtitle}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
