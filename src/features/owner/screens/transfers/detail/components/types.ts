export type ResolutionChoice =
  | 'transit_damage'
  | 'source_loss'
  | 'dest_excess'
  | 'tone_calibre_mismatch'
  | 'recount';

export interface ReceiveLineInput {
  itemId: string;
  importBoxes: number;
  destLocation: string;
  note: string;
}

export interface DiscrepancyInput {
  reason: string;
  proposal: string;
  faultParty: 'transporter' | 'source_warehouse' | 'dest_warehouse';
}

export interface TransferDetailPermissions {
  isOwner: boolean;
  isWarehouse: boolean;
  isSourceWarehouse: boolean;
  isDestWarehouse: boolean;
  canExport: boolean;
  canReceive: boolean;
  canApprove: boolean;
  canReject: boolean;
  isAuthorized: boolean;
}

export interface TransferStats {
  totalBoxes: number;
  totalSqm: number;
  receivedBoxes: number;
  receivedSqm: number;
  diffBoxes: number;
  diffSqm: number;
  diffValue: number;
}
