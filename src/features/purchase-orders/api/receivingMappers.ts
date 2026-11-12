import type { ApiResponse } from './purchaseOrdersApi';
import type { IntakeLine, PutawayContext, PutawayContextLine, PutawayTaskDetail, PutawayTaskLine, ReceivingContext, ReceivingDocument, ReceivingDocumentLine } from './receivingApi';

export type NativeReceivingDocument = ReceivingDocument & {
  arrival?: {
    header?: { arrivedAt?: string; deliveredBy?: string; deliveryReference?: string; purchaseOrderId?: string };
    items?: Array<{ _id: string; purchaseOrderItemId: string }>;
  };
  receipts?: Array<{ _id: string }>;
  custodyReceipts?: Array<{ _id: string }>;
  items?: Array<Omit<ReceivingDocumentLine, 'details'> & {
    purchaseOrderItemId?: string;
    destinationLocationId?: string;
    inspectionResult?: { qualityCode?: IntakeLine['qualityCode']; packagingCondition?: IntakeLine['packagingCondition']; handlingNote?: string };
    details?: Partial<ReceivingDocumentLine['details']> & { inspectedSourceLineId?: string };
  }>;
};

export function receivingDocumentDto(document: NativeReceivingDocument): ReceivingDocument {
  if (!document) return document;
  const arrival = document.arrival?.header;
  const arrivalLines = new Map((document.arrival?.items ?? []).filter(Boolean).map(item => [item._id, item.purchaseOrderItemId]));
  // Older drafts stored the contact in deliveredBy as "name - phone".
  const deliveredBy = arrival?.deliveredBy?.trim();
  const contactMatch = deliveredBy?.match(/^(?:(.+?) - )?(\+?[\d(). -]+)$/);
  const phone = contactMatch?.[2];
  const delivererContact = phone && /^\+?\d{7,15}$/.test(phone.replace(/[(). -]/g, '')) ? phone : undefined;
  return {
    ...document,
    header: {
      ...(document.header ?? {}),
      purchaseOrderId: document.header?.purchaseOrderId ?? arrival?.purchaseOrderId ?? '',
      arrivedAt: document.header?.arrivedAt ?? arrival?.arrivedAt,
      delivererName: document.header?.delivererName ?? (delivererContact ? contactMatch?.[1] : deliveredBy),
      delivererContact: document.header?.delivererContact ?? delivererContact,
      deliveryReference: document.header?.deliveryReference ?? arrival?.deliveryReference,
    },
    goodsReceiptId: document.goodsReceiptId ?? document.receipts?.filter(Boolean)[0]?._id,
    custodyReceiptIds: document.custodyReceiptIds ?? document.custodyReceipts?.filter(Boolean).map(receipt => receipt._id),
    lines: document.lines ?? document.items?.filter(Boolean).map(item => ({
      ...item,
      enteredUomCodeSnapshot: item.enteredUomCodeSnapshot ?? item.enteredUnit,
      details: {
        ...item.details,
        lotId: item.lotId,
        enteredQty: item.enteredQty,
        keptOnSite: item.details?.keptOnSite ?? item.details?.ownershipDecision === 'CUSTODY',
        handlingNote: item.details?.handlingNote ?? item.inspectionResult?.handlingNote ?? item.note,
        poLineId: item.details?.poLineId ?? item.purchaseOrderItemId
          ?? arrivalLines.get(item.details?.inspectedSourceLineId ?? '') ?? '',
        qualityCode: item.details?.qualityCode ?? item.inspectionResult?.qualityCode ?? 'PENDING',
        packagingCondition: item.details?.packagingCondition ?? item.inspectionResult?.packagingCondition ?? 'UNKNOWN',
        disposition: item.details?.disposition ?? (item.details?.ownershipDecision === 'CUSTODY'
          ? 'PENDING' : item.details?.ownershipDecision ?? 'ACCEPT'),
        receivingLocationId: item.details?.receivingLocationId ?? item.destinationLocationId,
      },
    })),
  };
}

type NativeLocation<T> = Omit<T, 'kind'> & { kind?: string; locationType?: string };

export function warehouseLocationDto<T extends { kind?: string; locationType?: string }>(location: T) {
  return { ...location, kind: location.kind ?? location.locationType ?? '' };
}

type NativeContext = Omit<ReceivingContext, 'lines' | 'locations'> & {
  purchaseOrder: ReceivingContext['purchaseOrder'] & {
    items?: Array<Omit<ReceivingContext['lines'][number], 'conversionSnapshot'> & { baseUnitsPerUnit: string }>;
  };
  lines?: ReceivingContext['lines'];
  locations: Array<NativeLocation<ReceivingContext['locations'][number]>>;
};

export function inspectionContextDto(context: NativeContext): ReceivingContext {
  return {
    ...context,
    lines: context.lines ?? (context.purchaseOrder.items ?? []).map(item => ({
      ...item, conversionSnapshot: item.baseUnitsPerUnit,
    })),
    locations: context.locations.map(warehouseLocationDto),
  };
}

type NativePutawayContext = Omit<PutawayContext, 'lines' | 'locations'> & {
  lines?: PutawayContextLine[];
  items?: PutawayContextLine[];
  locations: Array<NativeLocation<PutawayContext['locations'][number]>>;
};

export function putawayContextDto(context: NativePutawayContext): PutawayContext {
  return { ...context, lines: context.lines ?? context.items ?? [], locations: context.locations.map(warehouseLocationDto) };
}

export function putawayTaskDto(task: Omit<PutawayTaskDetail, 'lines'> & { lines?: PutawayTaskLine[]; items?: PutawayTaskLine[] }): PutawayTaskDetail {
  return { ...task, lines: task.lines ?? task.items ?? [] };
}

export const receivingDocumentListDto = <T extends { items?: NativeReceivingDocument[] }>(response: ApiResponse<T>) => ({
  ...response,
  data: response?.data
    ? { ...response.data, items: (response.data.items ?? []).filter(Boolean).map(receivingDocumentDto) }
    : response?.data,
});
