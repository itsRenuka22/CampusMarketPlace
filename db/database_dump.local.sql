--
-- PostgreSQL database dump
--

\restrict bXWfQLU5gp1CR03IJiaIPg23hdvSPw2kN4XSALzriwxgpFp0G42J8CSutdnNt95

-- Dumped from database version 15.14 (Homebrew)
-- Dumped by pg_dump version 15.14 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: listing_images; Type: TABLE; Schema: public; Owner: ekantkapgate
--

CREATE TABLE public.listing_images (
    id character varying(36) DEFAULT (gen_random_uuid())::text NOT NULL,
    image_url character varying(500) NOT NULL,
    is_primary boolean DEFAULT false,
    display_order integer DEFAULT 0,
    listing_id character varying(36) NOT NULL
);



--
-- Name: listings; Type: TABLE; Schema: public; Owner: ekantkapgate
--

CREATE TABLE public.listings (
    id character varying(36) DEFAULT (gen_random_uuid())::text NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    price numeric(38,2) NOT NULL,
    category character varying(50) NOT NULL,
    condition character varying(20) NOT NULL,
    location character varying(100) NOT NULL,
    status character varying(20) DEFAULT 'ACTIVE'::character varying,
    seller_id character varying(36) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);



--
-- Name: messages; Type: TABLE; Schema: public; Owner: ekantkapgate
--

CREATE TABLE public.messages (
    id character varying(36) DEFAULT (gen_random_uuid())::text NOT NULL,
    content text NOT NULL,
    is_read boolean DEFAULT false,
    sender_id character varying(36) NOT NULL,
    receiver_id character varying(36) NOT NULL,
    listing_id character varying(36),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);



--
-- Name: users; Type: TABLE; Schema: public; Owner: ekantkapgate
--

CREATE TABLE public.users (
    id character varying(36) DEFAULT (gen_random_uuid())::text NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(100) NOT NULL,
    password character varying(100) NOT NULL,
    full_name character varying(100) NOT NULL,
    student_id character varying(20),
    bio text,
    profile_image_url character varying(500),
    is_verified boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);



--
-- Data for Name: listing_images; Type: TABLE DATA; Schema: public; Owner: ekantkapgate
--

COPY public.listing_images (id, image_url, is_primary, display_order, listing_id) FROM stdin;
img-001	https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&h=300&fit=crop	t	1	listing-001
img-002	https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400&h=300&fit=crop	t	1	listing-002
img-003	https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop	t	1	listing-003
img-004	https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=400&h=300&fit=crop	t	1	listing-004
img-005	https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400&h=300&fit=crop	t	1	listing-005
img-006	https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=300&fit=crop	t	1	listing-006
img-007	https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=300&fit=crop	t	1	listing-007
img-008	https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=300&fit=crop	t	1	listing-008
img-009	https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop	t	1	listing-009
img-010	https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=400&h=300&fit=crop	t	1	listing-010
img-011	https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&h=300&fit=crop	t	1	listing-011
img-012	https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=400&h=300&fit=crop	t	1	listing-012
img-013	https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=300&fit=crop	t	1	listing-013
img-014	https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=300&fit=crop	t	1	listing-014
img-015	https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&h=300&fit=crop	t	1	listing-015
11a2ac8d-9c63-44cf-9f96-61ebc12e16ab	data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=	t	0	c3687985-4c4a-4838-8b55-0e0a5a5aac58
4f1e3c2c-b0f7-4fd8-a23b-5ab5c65c6827	/uploads/8fb2f33b-8007-4942-8c1b-fbe7a9422fa8.png	t	0	a4c5878d-7f1f-403f-99fe-5e5549a17608
523a3b77-c6fc-4f4e-a03b-efa28c893f82	/uploads/b054b65f-3432-4613-960e-d60afbb3308c.jpeg	t	0	5d734c1e-f384-45cd-9e29-2f6a18ff2815
fead14d2-54e8-4227-a64a-55f76cb37353	/uploads/b7eb79e6-76d7-4131-b4eb-330a97a610c6.jpg	t	0	3e204f69-40b9-4564-bfa9-f9975a927f10
d98724dd-4b3e-4b77-96ed-5e4b835b2061	/uploads/4b48645e-56ec-48cc-ba86-65d7fa451fe4.png	t	0	e5db52b3-0b10-41d3-9d9c-3e31ba620b00
63d3dc74-e5d4-4e13-a810-e66ec8fb9dde	/uploads/33463e09-c85b-4758-9d7f-c965275e7722.jpeg	t	0	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c
e7414c06-5cf8-42d0-a110-2bf65de5e3e9	/uploads/04d12c4f-694f-4114-96e5-64077cf4605b.jpeg	t	0	05288c4c-4f8e-40aa-a444-df1b2953127f
\.


--
-- Data for Name: listings; Type: TABLE DATA; Schema: public; Owner: ekantkapgate
--

COPY public.listings (id, title, description, price, category, condition, location, status, seller_id, created_at, updated_at) FROM stdin;
listing-001	Calculus Textbook - 8th Edition	Like-new calculus textbook for Math 30/31. Used for one semester, no writing or highlighting inside. Perfect condition with all pages intact. Great for students looking to save money on textbooks!	45.99	Textbooks	Like New	Student Union	ACTIVE	user-001	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-002	MacBook Pro 2020 - 16GB RAM, 512GB SSD	Excellent condition MacBook Pro. Perfect for programming and design work. Comes with original charger and box. Minor scratches on the bottom but screen and keyboard are pristine.	899.00	Electronics	Good	Engineering Building	ACTIVE	user-002	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-003	Study Desk with Chair	Wooden study desk with matching chair. Great for dorm room or apartment. Some minor wear but fully functional. Easy to assemble and disassemble for moving.	80.00	Furniture	Good	On Campus	SOLD	user-003	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-004	Nintendo Switch with Games	Nintendo Switch console with 3 games: Mario Kart, Zelda, and Animal Crossing. Console is in excellent condition. Perfect for dorm room entertainment!	250.00	Entertainment	Like New	Student Union	ACTIVE	user-004	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-005	Winter Jacket - Size M	Warm winter jacket, perfect for cold weather. Barely worn, excellent condition. Brand: North Face. Great for San Jose winters!	35.00	Clothing	Like New	Library	ACTIVE	user-005	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-006	Chemistry Lab Goggles	Safety goggles for chemistry lab. Brand new, never used. Required for Chem 1A and 1B. Still in original packaging.	15.00	Other	New	Science Building	ACTIVE	user-006	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-007	Linear Algebra Textbook	Linear Algebra textbook for Math 133A. Good condition, some highlighting but all pages intact. Includes practice problems and solutions.	39.99	Textbooks	Good	Engineering Building	ACTIVE	user-002	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-008	Statistics Study Guide	Comprehensive study guide for Statistics 95. Includes practice problems and solutions. Great for exam preparation!	25.00	Textbooks	Good	Business Building	ACTIVE	user-003	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-009	Gaming Chair - Black	Comfortable gaming chair in excellent condition. Perfect for long study sessions or gaming. Adjustable height and lumbar support.	120.00	Furniture	Like New	Student Union	ACTIVE	user-004	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-010	iPhone 12 - 128GB	iPhone 12 in good condition. Screen protector applied since day one. Comes with original box and charger. Battery health 87%.	450.00	Electronics	Good	Engineering Building	ACTIVE	user-002	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-011	Physics Lab Manual	Physics lab manual for Phys 2A. All experiments completed but manual is in good condition. Great reference for future students.	20.00	Textbooks	Good	Science Building	ACTIVE	user-006	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-012	Yoga Mat - Purple	High-quality yoga mat, barely used. Perfect for dorm room workouts or yoga classes. Easy to clean and store.	25.00	Sports & Outdoors	Like New	Student Union	ACTIVE	user-007	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-013	Desk Lamp with USB Port	LED desk lamp with USB charging port. Perfect for studying. Adjustable brightness and color temperature. Great for dorm rooms!	30.00	Electronics	Like New	Library	ACTIVE	user-001	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-014	Backpack - Hiking Style	Durable hiking backpack, perfect for campus life. Multiple compartments and laptop sleeve. Water resistant.	45.00	Other	Good	Student Union	ACTIVE	user-005	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
listing-015	Organic Chemistry Textbook	Organic Chemistry textbook for Chem 30A. Excellent condition, no writing inside. Includes study guide and practice problems.	55.00	Textbooks	Like New	Science Building	ACTIVE	user-006	2025-10-06 01:30:06.664321	2025-10-06 01:30:06.667907
1ebe3a9c-f69a-416e-8211-5f7a5854a807	cool TCP/IP listing	cool TCP/IP listing cool TCP/IP listing cool TCP/IP listing cool TCP/IP listing cool TCP/IP listing	2.12	electronics	good	campus	DELETED	user-ekant	2025-10-06 12:03:10.107788	2025-10-06 12:24:18.722267
a4c5878d-7f1f-403f-99fe-5e5549a17608	throughput listener book	throughput listener book throughput listener book throughput listener book throughput listener book	23.00	electronics	good	campus	DELETED	user-ekant	2025-10-06 12:17:42.332455	2025-10-06 12:24:55.002263
c3687985-4c4a-4838-8b55-0e0a5a5aac58	Test Image Listing	Testing image upload functionality	25.00	Electronics	good	Student Union	DELETED	user-ekant	2025-10-06 12:05:25.561907	2025-10-06 12:26:28.972748
5d734c1e-f384-45cd-9e29-2f6a18ff2815	cool anime wallpaper	cool anime wallpaper cool anime wallpaper cool anime wallpaper cool anime wallpaper	22.98	other	good	campus	ACTIVE	user-ekant	2025-10-06 12:27:13.121076	2025-10-06 12:27:13.12108
3e204f69-40b9-4564-bfa9-f9975a927f10	ubuntu wallpaper	ubuntu wallpaper in very good condition. ubuntu wallpaper in very good condition	12.00	textbooks	good	campus	ACTIVE	user-ekant	2025-10-06 16:51:36.629918	2025-10-06 16:51:36.629918
e5db52b3-0b10-41d3-9d9c-3e31ba620b00	tcp ip test book	tcp ip test book  tcp ip test book  tcp ip test book  tcp ip test book  tcp ip test book  tcp ip test book  tcp ip test book	434.99	textbooks	good	campus	ACTIVE	user-ekant	2025-10-06 16:57:16.673974	2025-10-06 16:57:16.673975
4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	college on sale	college on sale  college on sale  college on sale  college on sale  college on sale  college on sale	22.98	textbooks	good	engineering	ACTIVE	user-ekant	2025-10-06 16:59:30.466825	2025-10-06 16:59:30.466825
05288c4c-4f8e-40aa-a444-df1b2953127f	idk about this listing	idk about this listing idk about this listing idk about this listing idk about this listing idk about this listing	43.00	other	good	campus	DELETED	30e5ca00-003b-44d9-aa10-17c587d63ce1	2025-10-06 17:05:31.289627	2025-10-06 23:05:06.889369
\.


--
-- Data for Name: messages; Type: TABLE DATA; Schema: public; Owner: ekantkapgate
--

COPY public.messages (id, content, is_read, sender_id, receiver_id, listing_id, created_at) FROM stdin;
8bbb15f2-2af1-47bc-9caf-29c5f424aa5e	still getting 2 msg?	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:44:28.143908
c41d3eee-b922-48e8-96f3-169013a0db73	nah bro	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:44:41.770451
b758a205-691b-437f-b1c2-c6d80f37c7cf	why not	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:46:08.091562
2e81cad0-2690-48df-baaf-9c365ba36e12	its ok	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:48:08.507973
1e3f5d23-734a-4296-8f9a-9163751c0164	what	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:48:15.992231
0fcfebc6-deea-402e-8723-1b9fae972b77	what cool	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:49:51.584598
ba560ca1-081e-40bc-9b60-44096f94e8ad	idk	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:49:59.779679
593e4cc3-2bbc-4c8c-9afe-85ed108340ec	you should know	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:51:58.55128
54f04266-4c1c-42cf-88c8-c7761e6b5ae8	what	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:52:07.135855
f0b65890-d0a1-4143-8f6e-4fe6a129db79	nothing	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:52:18.472725
faadaf1d-ddcf-4b5b-b5bf-2e4777fabdf3	its notification	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:53:51.749561
94e9a1d8-6c8a-498e-b8be-ff4025c95180	what	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:53:56.891642
237030d9-acdb-47b9-ae6f-6d333ab24903	noting	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:54:03.977147
ee8dcc06-eefd-4d4e-a31a-12870c334580	why	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:55:03.031267
72608dec-e799-4b31-af35-3bbe83a5e49e	oops	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:55:11.284176
50a6d3dd-71ff-48df-b9e5-1b10a9dceca6	Hi! I'm interested in your listing "tcp ip test book". Is it still available?	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:01:33.904079
3df2bbbc-eaa1-49be-bc9f-84cf8ae99c88	Hi! I'm interested in your listing "tcp ip test book". Is it still available?	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:01:33.905263
59ff17d9-6d0f-4770-b9b1-487585b1387f	yes it is available	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:01:49.243289
944ce4c6-6c7e-494e-89cd-a1ddfaceaf93	nice	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:01:55.931394
cc396e4b-d519-436e-a709-b12f3abc51e7	hey	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:02:53.984875
bad8ff1f-02f7-4dc9-a402-e66403235061	hey man	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:02:59.701858
940dd6e4-fa45-4a7f-8686-2eb633d68fd5	what	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:04:02.316713
c17e1469-2051-4a05-9538-af0bbc5c4eff	nothing	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:04:09.967203
16bf4f9e-d273-4945-9b19-1903cf8d0b13	cool	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:04:16.277672
2a6051e7-c127-48e6-94fc-4a12e9d535c4	yup	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:04:30.520184
11c70c63-ae76-4854-8383-7517376bf938	cool	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:04:42.928125
c58caffd-f8da-4506-b952-f7c2d9abf206	Hi! I'm interested in your listing "idk about this listing". Is it still available?	t	afb28d75-4f30-41ae-937c-48782d303c23	30e5ca00-003b-44d9-aa10-17c587d63ce1	05288c4c-4f8e-40aa-a444-df1b2953127f	2025-10-06 17:08:45.402787
1123cb03-9e76-45d6-b54f-7e4d57067d78	Hi! I'm interested in your listing "idk about this listing". Is it still available?	t	afb28d75-4f30-41ae-937c-48782d303c23	30e5ca00-003b-44d9-aa10-17c587d63ce1	05288c4c-4f8e-40aa-a444-df1b2953127f	2025-10-06 17:08:45.403999
034d4eeb-2d9d-44d1-b486-c676fe0e7a9e	Hi! I'm interested in your listing "tcp ip test book". Is it still available?	t	afb28d75-4f30-41ae-937c-48782d303c23	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:10:10.35143
7371c6a3-d45e-4e48-a7f6-be642cd9e4da	Hi! I'm interested in your listing "tcp ip test book". Is it still available?	t	afb28d75-4f30-41ae-937c-48782d303c23	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:10:10.352066
bd435cd0-a4b7-4c25-a9b6-a81e60b6afe4	yes rini	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	afb28d75-4f30-41ae-937c-48782d303c23	05288c4c-4f8e-40aa-a444-df1b2953127f	2025-10-06 17:11:05.596889
e2065413-0824-40e8-b521-9bb98f6684a4	yes it is available	t	user-ekant	afb28d75-4f30-41ae-937c-48782d303c23	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:10:19.787484
f5db0c53-0d8f-4528-bebf-a6d55da722b7	awsome	t	afb28d75-4f30-41ae-937c-48782d303c23	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 17:10:28.228505
341830b3-a9d0-467a-a9d2-b7ddd8b78db1	hi Rajesh	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 22:18:29.245603
8836dfcc-a6dc-4f2f-b633-d6b31345a64a	whats the final quote	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 22:18:48.35623
e41bdcc6-b403-4dd4-ad3d-10f7b8f22204	hi is the book availa	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	e5db52b3-0b10-41d3-9d9c-3e31ba620b00	2025-10-06 22:41:31.020815
149bd24e-1176-4cc4-bbf6-d72a3f50df7e	Hi! I'm interested in your listing "college on sale". Is it still available?	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 22:42:13.365913
056e3a9e-c868-4618-8f42-b40a6b711a10	Hi! I'm interested in your listing "college on sale". Is it still available?	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 22:42:13.366451
5d331dc2-aca4-4252-88cb-0c6723aabfea	hi wer	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 22:42:49.938752
c0f1b4ff-83e8-4b75-9d04-c6cd8fc914e9	Hi! I'm interested in your listing "cool anime wallpaper". Is it still available?	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:41:54.207201
5aab2c38-e700-41c8-bc7a-3801c45d08b8	Hi! I'm interested in your listing "cool anime wallpaper". Is it still available?	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	5d734c1e-f384-45cd-9e29-2f6a18ff2815	2025-10-06 16:41:54.207588
ac647825-c83f-484c-8962-79d4a31156f9	wtf	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 23:33:57.778894
e43cbf04-2b83-4522-b760-55924c70a407	do not curse	t	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 23:34:36.720384
04b15112-2a48-4a50-854f-979b3ec711e3	do not curse	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	30e5ca00-003b-44d9-aa10-17c587d63ce1	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 23:34:10.802455
6ce36075-d1a5-4691-baf3-40ad55d375ad	what	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 23:46:44.916637
27d07aa5-632b-4d21-adf5-53a01ca3b105	sorry	t	30e5ca00-003b-44d9-aa10-17c587d63ce1	user-ekant	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-06 23:47:52.560699
2ce62e26-ccea-4d9c-80b0-fb8eff112117	hi	f	user-ekant	30e5ca00-003b-44d9-aa10-17c587d63ce1	4b7fbbaa-a576-45b0-a6b9-0604d6f40e8c	2025-10-07 10:33:42.700417
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: ekantkapgate
--

COPY public.users (id, username, email, password, full_name, student_id, bio, profile_image_url, is_verified, created_at, updated_at) FROM stdin;
user-001	sarah_j	sarah.johnson@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	Sarah Johnson	SJSU001	Computer Science student, love coding and helping others!	https://images.unsplash.com/photo-1494790108755-2616b612b786?w=150&h=150&fit=crop&crop=face	t	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-002	mike_chen	mike.chen@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	Mike Chen	SJSU002	Engineering student, passionate about technology and innovation.	https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face	t	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-003	emily_davis	emily.davis@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	Emily Davis	SJSU003	Business student, entrepreneur at heart.	https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face	f	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-004	alex_martinez	alex.martinez@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	Alex Martinez	SJSU004	Art student, creative soul who loves gaming.	https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face	t	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-005	jessica_lee	jessica.lee@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	Jessica Lee	SJSU005	Fashion design student, always looking for unique pieces.	https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face	f	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-006	david_park	david.park@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	David Park	SJSU006	Chemistry student, love science and helping others learn.	https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face	t	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-007	anna_wilson	anna.wilson@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	Anna Wilson	SJSU007	Psychology student, interested in human behavior and mental health.	https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face	t	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-008	tom_brown	tom.brown@sjsu.edu	$2a$10$N9qo8uLOickgx2ZMRZoMye	Tom Brown	SJSU008	Sports science student, athlete and fitness enthusiast.	https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=face	f	2025-10-06 01:30:06.663445	2025-10-06 01:30:06.667756
user-ekant	ekant.cool	ekant.cool@sjsu.edu	$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi	Ekant Kapgate	SJSU999	Computer Science student, passionate about technology and innovation.	/avatars/ekant.jpg	t	2025-10-06 11:38:01.278494	2025-10-06 11:38:01.278494
user-admin	admin	admin@sjsu.edu	$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi	Campus Marketplace Admin	ADMIN001	System administrator for Campus Marketplace platform.	/avatars/admin.jpg	t	2025-10-06 11:38:01.278494	2025-10-06 11:38:01.278494
03214f5c-69be-4637-ac5b-66c51cdbcae8	abhi.cool	abhi.cool@sjsu.edu	$2a$10$FyqAbzEg/20Ou8mR.9dGa.gLCcYtYE3u9BEOblCuznTe/2QDz/Dvy	abhishek	\N	\N	\N	f	2025-10-06 13:24:33.351223	2025-10-06 13:24:33.351234
30e5ca00-003b-44d9-aa10-17c587d63ce1	rajesh.cool	rajesh.cool@sjsu.edu	$2a$10$B9/cqTHe0CiBMmpoyiAyWeMAeiE8duvD.MAlIOaN4kMnU0bXEBrQS	rajesh	\N	\N	\N	t	2025-10-06 13:25:57.792956	2025-10-06 13:25:57.792976
aba5be6f-39c9-46d4-a3e8-3aaad8d1586a	test.user	test.user@sjsu.edu	$2a$10$MouLLB9Xf4XERolOMRf7MundJbKgv/4Bs4p4rbnEJuOrlcRkNvdeW	Test User	SJSU123456	\N	\N	t	2025-10-06 13:31:38.736554	2025-10-06 13:31:38.736556
5c01133b-5fe8-4ddf-a6a8-d90f5f3739d7	gaurav.cool	gaurav.cool@sjsu.edu	$2a$10$A0Ftg952pTe2YBOkzDrzCuVD182/YkcBhAt9YREDRj8qnL4GOFZZ6	Gaurav	SJSU1292	\N	\N	t	2025-10-06 13:32:55.55789	2025-10-06 13:32:55.557895
afb28d75-4f30-41ae-937c-48782d303c23	rini.dull	rini.dull@sjsu.edu	$2a$10$lIyLPNSyaX9cO9UrHURIf.SAXoSFVlUECIEqFLn3MUzWl3PYSNGsC	Rini	SJSU23123	\N	\N	f	2025-10-06 17:08:18.593834	2025-10-06 17:08:18.593836
\.


--
-- Name: listing_images listing_images_pkey; Type: CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.listing_images
    ADD CONSTRAINT listing_images_pkey PRIMARY KEY (id);


--
-- Name: listings listings_pkey; Type: CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.listings
    ADD CONSTRAINT listings_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: idx_listings_category; Type: INDEX; Schema: public; Owner: ekantkapgate
--

CREATE INDEX idx_listings_category ON public.listings USING btree (category);


--
-- Name: idx_listings_seller; Type: INDEX; Schema: public; Owner: ekantkapgate
--

CREATE INDEX idx_listings_seller ON public.listings USING btree (seller_id);


--
-- Name: idx_listings_status; Type: INDEX; Schema: public; Owner: ekantkapgate
--

CREATE INDEX idx_listings_status ON public.listings USING btree (status);


--
-- Name: idx_messages_listing; Type: INDEX; Schema: public; Owner: ekantkapgate
--

CREATE INDEX idx_messages_listing ON public.messages USING btree (listing_id);


--
-- Name: idx_messages_receiver; Type: INDEX; Schema: public; Owner: ekantkapgate
--

CREATE INDEX idx_messages_receiver ON public.messages USING btree (receiver_id);


--
-- Name: idx_messages_sender; Type: INDEX; Schema: public; Owner: ekantkapgate
--

CREATE INDEX idx_messages_sender ON public.messages USING btree (sender_id);


--
-- Name: listing_images listing_images_listing_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.listing_images
    ADD CONSTRAINT listing_images_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id);


--
-- Name: listings listings_seller_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.listings
    ADD CONSTRAINT listings_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.users(id);


--
-- Name: messages messages_listing_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.listings(id);


--
-- Name: messages messages_receiver_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_receiver_id_fkey FOREIGN KEY (receiver_id) REFERENCES public.users(id);


--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: ekantkapgate
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--

\unrestrict bXWfQLU5gp1CR03IJiaIPg23hdvSPw2kN4XSALzriwxgpFp0G42J8CSutdnNt95

