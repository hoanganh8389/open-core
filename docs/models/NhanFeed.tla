----------------------------- MODULE NhanFeed -----------------------------
\* [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — đặc tả phía nhận feed (decideApply, ADR-0003 §2.6). Cùng ngữ nghĩa với nhan-feed.model.mjs.
\* Một bản ghi ở chủ: v1 thêm, v2 sửa, v3 xoá, v4 khôi phục. Kênh không thứ tự, có lặp.
\* Chạy TLC:  java -cp tla2tools.jar tlc2.TLC -config NhanFeed.cfg NhanFeed.tla
EXTENDS Naturals

Deleted(v) == v = 3
VARIABLES published, local, maxSeen
vars == << published, local, maxSeen >>

None == [version |-> 0, deleted |-> FALSE, present |-> FALSE]
Init == published = 0 /\ local = None /\ maxSeen = 0

Publish == /\ published < 4 /\ published' = published + 1 /\ UNCHANGED << local, maxSeen >>

\* decideApply: chưa có ⇒ thêm (xoá ⇒ bia mộ); mới hơn ⇒ sửa / bia mộ; cũ hơn hoặc bằng ⇒ bỏ
Receive == \E v \in 1..published :
             IF ~local.present \/ v > local.version
               THEN /\ local' = [version |-> v, deleted |-> Deleted(v), present |-> TRUE]
                    /\ maxSeen' = IF v > maxSeen THEN v ELSE maxSeen
                    /\ UNCHANGED published
               ELSE UNCHANGED vars

Next == Publish \/ Receive
Spec == Init /\ [][Next]_vars

NoRollback      == local.version = maxSeen
OnlyPublished   == local.present => local.version <= published
NoResurrection  == (local.present /\ local.version = 3) => local.deleted
=============================================================================
