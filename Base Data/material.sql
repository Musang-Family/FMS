-- Base data: learning materials (materi pembelajaran)
-- Inserts into "materials". Idempotent on unique "name" via ON CONFLICT DO NOTHING.
-- type -> MaterialType enum; status -> MaterialStatus enum (all "Siap Pakai" = READY_TO_USE).

INSERT INTO materials
(id, "name", "type", status, material_link, created_at, updated_at, deleted_at)
VALUES
('cmrkjmb1m0000a1b2257df755', 'AERODINAMIKA 2', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1ydV18lpgk2LjY5hhaZqXxbpilTon2hGQ/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0001a1b25fa9595a', 'PUSAT GRAVITASI', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/189KPfAS7Lap5yfzuD21KIMBKAhkUQ0w1/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0002a1b2716bd53e', 'Aerodynamics', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1iBH8s9cvlpD3DRyQZlbmv6XT37zPMaj1/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0003a1b24cfef1da', 'AYO MENJELAJAH DUNIA WARNA', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1mbYgT6Kh94iemaL5c1epHAE7w4vNznuU/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0004a1b2fbe030e4', 'Reaksi Kimia', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1hMA7LobvSjGb5gzL0dZdmuK8KbLS0ACz/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0005a1b2958f69b7', 'Greetings English Lesson', 'ENGLISH', 'READY_TO_USE', 'https://drive.google.com/file/d/1zSS3BJXsK5NZOO568V_D4by9I_wMsIiZ/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0006a1b2f2675727', 'Mengenal Warna', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1eKwb1UrCL5yLFxKgyx83FvWNoQLrcy7z/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0007a1b2842e2381', 'SISTEM HIDROLIK', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/12DBY9c-ssVeIBx0pr8J8fha1ddS-sTNn/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0008a1b2310a7d10', 'GARAM', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1nPJBCBcNaxzyLfMl0SQq2NJxo-S6eJn6/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n0009a1b2327d0240', 'The Fun of Storytelling (1)', 'ENGLISH', 'READY_TO_USE', 'https://drive.google.com/file/d/1JGPV3Y9K7pQyYiCUgvCheQuTVGAx1I4N/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000aa1b286edca1d', 'Waktu Kita Sehari-hari', 'OTHER', 'READY_TO_USE', 'https://drive.google.com/file/d/1p8UIVLhUEg0WL6hkJ6hRadFXeJkrsqiS/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ba1b25fcad469', 'PENCERMINAN', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1DNMTE8nNkcRRCNIopFPi-S_DL43ne9HY/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ca1b2ba36fa41', 'EXPRESS YOUR FEELINGS', 'ENGLISH', 'READY_TO_USE', 'https://drive.google.com/file/d/1NdY4_bF9ys8vE0JyBpHjJcKZQIJWS3tA/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000da1b26d6fbc32', 'DUNIA TUMBUHAN', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1Jpe4cfzFuDBYLuUuRJo3H8RUccFQF7Ff/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ea1b28a2a15d9', 'SISTEM PENCERNAN', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1b1IUk_svtIX3v8b9L6TKkrNFjC_C7TVV/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000fa1b25475cbc0', 'Gelombang Suara', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1wAoBawD9Mb4-ROTELZKBkOwi2fxbtmrQ/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ga1b2618f2e02', 'revisi_Anak Pahlawan Kebersihan', 'SELF_CARE', 'READY_TO_USE', 'https://drive.google.com/file/d/1rbDVXKAp7B5vs7coUVi1slVnZT0hb79O/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ha1b21e6668e2', 'ASAM DAN BASA', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1ZOEEuRsidVmy_87Fz-bSNDWUojijyVkn/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ia1b2fbf680aa', 'SISTEM PERNAPASAN', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1E5WnrVwEMlEY-K6-6UcSQJCJ7j2vjbH8/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ja1b261394a3c', 'Template_Modul_SCIFun', 'OTHER', 'READY_TO_USE', 'https://drive.google.com/file/d/1NGEtY3U1iqTIDEwmt9qMlXObOyrXRFz8/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ka1b2a1c8a063', 'Ide materi', 'SELF_CARE', 'READY_TO_USE', 'https://drive.google.com/file/d/1ITPFiTVl_z6Mtqlud6e2GRFEZa7iy8pe/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000la1b297181844', 'ACTIVITY PROBLEM SOLVING', 'OTHER', 'READY_TO_USE', 'https://docs.google.com/document/d/1KwQJ3eeu0mMrXI8fB1lUsyUIO2QsO36vL0qyS_FdpF0/edit?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1n000ma1b2da953bd2', 'PECAHAN', 'MATH', 'READY_TO_USE', 'https://drive.google.com/file/d/1-7OF_15SZrSI70Qn-Xs1dbIq_CsOUwq8/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000na1b22e41dff8', 'Induction Project Leader', 'OTHER', 'READY_TO_USE', 'https://drive.google.com/file/d/1MhAVTu66SWnF1tkrkIpIU9bqiU41oZPP/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000oa1b2aa626ff0', 'TABUNGAN CERIA', 'SELF_CARE', 'READY_TO_USE', 'https://drive.google.com/file/d/1CvZibvx-y3f-lnRof7UrPso-U0YQw-Dw/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000pa1b2e5a6bf2c', 'Save the Ocean', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1tpliz3hik4ub2Q4hGAmiBRdooqb-YdAj/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000qa1b27a6937d6', 'Energi dan Perubahannya', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1x54Agheuo4Ht0WgohKWaEgxeSq1knjwg/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000ra1b25d580417', 'PROBLEM SOLVING', 'OTHER', 'READY_TO_USE', 'https://drive.google.com/file/d/1wjCrlQOFa_bIlCj2e0_qJydLCdTIyxfn/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000sa1b22c83cd0f', 'Mengenal Wujud Benda', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1zPi_OiiLS8As5i7nZHAGqcu64YV0Rox-/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000ta1b2a5721430', 'KEAJAIBAN SAMPAH', 'SCIENCE', 'READY_TO_USE', 'https://drive.google.com/file/d/1T1J9Bko21Gw3ObxYdybMUfF3EoHnTEy5/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL),
('cmrkjmb1o000ua1b2146acbc6', 'Dunia Angka', 'MATH', 'READY_TO_USE', 'https://drive.google.com/file/d/1kLUugSyBhNojoqPaUc9gAznrGi7M9ibF/view?usp=drive_web', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL)
ON CONFLICT ("name") DO NOTHING;
