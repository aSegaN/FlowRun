-- CreateIndex
CREATE INDEX "piece_achat_pieceSourceId_idx" ON "piece_achat"("pieceSourceId");

-- CreateIndex
CREATE INDEX "piece_vente_pieceSourceId_idx" ON "piece_vente"("pieceSourceId");

-- CreateIndex
CREATE INDEX "risque_statut_idx" ON "risque"("statut");
