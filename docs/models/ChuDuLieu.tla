---------------------------- MODULE ChuDuLieu ----------------------------
\* [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — đặc tả trục chủ dữ liệu qua hai bản cài (S004-DB-4, bizcity_sync@1).
\* Cùng ngữ nghĩa với docs/models/chu-du-lieu.model.mjs (bộ duyệt tools/kiem-mo-hinh.mjs chạy trong pnpm test, gọi hàm luật thật).
\* Chạy TLC:  java -cp tla2tools.jar tlc2.TLC -config ChuDuLieu.cfg ChuDuLieu.tla
\* OldProtocol = TRUE tái hiện lỗi L-96 (bên giao tự đặt epoch + 1, chủ mới không nhận) ⇒ TLC phải báo vi phạm ReplicaAcceptsOwner.
EXTENDS Naturals, FiniteSets

CONSTANTS MaxVer, MaxEpoch, OldProtocol
A == "cake"
K == "ketoan"

VARIABLES a, k, target, sent, applied, kVer
vars == << a, k, target, sent, applied, kVer >>

Rec(o, e, s) == [owner |-> o, epoch |-> e, state |-> s]

Init == /\ a = Rec(A, 1, "local")
        /\ k = Rec(K, 1, "local")
        /\ target = "none"
        /\ sent = {}
        /\ applied = 0
        /\ kVer = 0

\* decideLocalWrite
CanWrite(r, inst) == r.state = "local" /\ r.owner = inst
\* decideIncomingChange
Accepts(r, from, e) == r.state = "replica" /\ r.owner = from /\ e = r.epoch

Freeze == /\ a.state = "local" /\ a.owner = A
          /\ a' = [a EXCEPT !.state = "transferring"] /\ target' = K
          /\ UNCHANGED << k, sent, applied, kVer >>

Cancel == /\ a.state = "transferring" /\ a.owner = A
          /\ a' = [a EXCEPT !.state = "local"] /\ target' = "none"
          /\ UNCHANGED << k, sent, applied, kVer >>

\* Chủ mới nhận chủ: epoch = max(epoch mình, epoch bên giao) + 1
Accept == /\ ~OldProtocol
          /\ a.state = "transferring" /\ target = K /\ k.state = "local" /\ k.epoch <= a.epoch
          /\ a.epoch + 1 <= MaxEpoch
          /\ k' = [k EXCEPT !.epoch = (IF k.epoch > a.epoch THEN k.epoch ELSE a.epoch) + 1]
          /\ UNCHANGED << a, target, sent, applied, kVer >>

\* Bên giao kích hoạt với epoch chủ mới công bố (phải lớn hơn epoch mình)
Activate == /\ ~OldProtocol
            /\ a.state = "transferring" /\ target = K /\ k.epoch > a.epoch
            /\ a' = Rec(K, k.epoch, "replica")
            /\ UNCHANGED << k, target, sent, applied, kVer >>

\* Giao thức cũ (lỗi L-96): bên giao tự cộng 1, không hỏi chủ mới
ActivateOld == /\ OldProtocol
               /\ a.state = "transferring" /\ target = K /\ a.epoch + 1 <= MaxEpoch
               /\ a' = Rec(K, a.epoch + 1, "replica")
               /\ UNCHANGED << k, target, sent, applied, kVer >>

Publish == /\ k.state = "local" /\ kVer < MaxVer
           /\ kVer' = kVer + 1 /\ sent' = sent \cup {<< k.epoch, kVer + 1 >>}
           /\ UNCHANGED << a, k, target, applied >>

\* Kênh không thứ tự, có lặp: nhận bất kỳ thông điệp đã phát
Receive == \E m \in sent : /\ Accepts(a, K, m[1]) /\ m[2] > applied
                          /\ applied' = m[2]
                          /\ UNCHANGED << a, k, target, sent, kVer >>

Next == Freeze \/ Cancel \/ Accept \/ Activate \/ ActivateOld \/ Publish \/ Receive
Spec == Init /\ [][Next]_vars

\* ---- Bất biến (cùng tên với bộ duyệt JS) ----
ReplicaNoWrite       == a.state = "replica" => ~CanWrite(a, A)
ReplicaFollowsTarget == a.state = "replica" => a.owner = target
ReplicaAcceptsOwner  == a.state = "replica" => Accepts(a, K, k.epoch)
EpochBounded         == a.epoch \in 1..MaxEpoch /\ k.epoch \in 1..MaxEpoch
=============================================================================
