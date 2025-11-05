-- Campus Marketplace Database Setup and Dummy Data
-- This script creates the database schema and populates it with comprehensive test data

-- Create Users Table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    student_id VARCHAR(20),
    bio TEXT,
    profile_image_url VARCHAR(500),
    is_verified BOOLEAN DEFAULT FALSE,
    suspended BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Listings Table
CREATE TABLE IF NOT EXISTS listings (
    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    category VARCHAR(50) NOT NULL,
    condition VARCHAR(20) NOT NULL,
    location VARCHAR(100) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    seller_id VARCHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id) REFERENCES users(id)
);

-- Create Listing Images Table
CREATE TABLE IF NOT EXISTS listing_images (
    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    image_url VARCHAR(500) NOT NULL,
    is_primary BOOLEAN DEFAULT FALSE,
    display_order INTEGER DEFAULT 0,
    listing_id VARCHAR(36) NOT NULL,
    FOREIGN KEY (listing_id) REFERENCES listings(id)
);

-- Create Messages Table
CREATE TABLE IF NOT EXISTS messages (
    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    sender_id VARCHAR(36) NOT NULL,
    receiver_id VARCHAR(36) NOT NULL,
    listing_id VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id),
    FOREIGN KEY (listing_id) REFERENCES listings(id)
);

-- Create Reports Table
CREATE TABLE IF NOT EXISTS reports (
    id BIGINT PRIMARY KEY DEFAULT nextval('reports_id_seq'),
    entity_id VARCHAR(36) NOT NULL,
    reporter_id VARCHAR(36) NOT NULL,
    report_type VARCHAR(50) NOT NULL,
    notes TEXT,
    evidence_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'PENDING',
    description TEXT,
    entity_type VARCHAR(20) DEFAULT 'LISTING',
    reporter_email VARCHAR(100),
    admin_notes TEXT,
    resolved_at TIMESTAMP,
    resolved_by VARCHAR(36),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert Dummy Users
INSERT INTO users (id, username, email, password, full_name, student_id, bio, profile_image_url, is_verified) VALUES
('admin-000', 'admin', 'admin@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Campus Admin', NULL, 'Site administrator account (seeded for dev)', '/avatars/admin.jpg', true),
('user-001', 'sarah_j', 'sarah.johnson@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Sarah Johnson', 'SJSU001', 'Computer Science student, love coding and helping others!', '/avatars/sarah.jpg', true),
('user-002', 'mike_chen', 'mike.chen@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Mike Chen', 'SJSU002', 'Engineering student, passionate about technology and innovation.', '/avatars/mike.jpg', true),
('user-003', 'emily_davis', 'emily.davis@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Emily Davis', 'SJSU003', 'Business student, entrepreneur at heart.', '/avatars/emily.jpg', false),
('user-004', 'alex_martinez', 'alex.martinez@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Alex Martinez', 'SJSU004', 'Art student, creative soul who loves gaming.', '/avatars/alex.jpg', true),
('user-005', 'jessica_lee', 'jessica.lee@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Jessica Lee', 'SJSU005', 'Fashion design student, always looking for unique pieces.', '/avatars/jessica.jpg', false),
('user-006', 'david_park', 'david.park@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'David Park', 'SJSU006', 'Chemistry student, love science and helping others learn.', '/avatars/david.jpg', true),
('user-007', 'anna_wilson', 'anna.wilson@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Anna Wilson', 'SJSU007', 'Psychology student, interested in human behavior and mental health.', '/avatars/anna.jpg', true),
('user-008', 'tom_brown', 'tom.brown@sjsu.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMye', 'Tom Brown', 'SJSU008', 'Sports science student, athlete and fitness enthusiast.', '/avatars/tom.jpg', false);

-- Insert Dummy Listings
INSERT INTO listings (id, title, description, price, category, condition, location, status, seller_id) VALUES
('listing-001', 'Calculus Textbook - 8th Edition', 'Like-new calculus textbook for Math 30/31. Used for one semester, no writing or highlighting inside. Perfect condition with all pages intact. Great for students looking to save money on textbooks!', 45.99, 'Textbooks', 'Like New', 'Student Union', 'ACTIVE', 'user-001'),
('listing-002', 'MacBook Pro 2020 - 16GB RAM, 512GB SSD', 'Excellent condition MacBook Pro. Perfect for programming and design work. Comes with original charger and box. Minor scratches on the bottom but screen and keyboard are pristine.', 899.00, 'Electronics', 'Good', 'Engineering Building', 'ACTIVE', 'user-002'),
('listing-003', 'Study Desk with Chair', 'Wooden study desk with matching chair. Great for dorm room or apartment. Some minor wear but fully functional. Easy to assemble and disassemble for moving.', 80.00, 'Furniture', 'Good', 'On Campus', 'SOLD', 'user-003'),
('listing-004', 'Nintendo Switch with Games', 'Nintendo Switch console with 3 games: Mario Kart, Zelda, and Animal Crossing. Console is in excellent condition. Perfect for dorm room entertainment!', 250.00, 'Entertainment', 'Like New', 'Student Union', 'ACTIVE', 'user-004'),
('listing-005', 'Winter Jacket - Size M', 'Warm winter jacket, perfect for cold weather. Barely worn, excellent condition. Brand: North Face. Great for San Jose winters!', 35.00, 'Clothing', 'Like New', 'Library', 'ACTIVE', 'user-005'),
('listing-006', 'Chemistry Lab Goggles', 'Safety goggles for chemistry lab. Brand new, never used. Required for Chem 1A and 1B. Still in original packaging.', 15.00, 'Other', 'New', 'Science Building', 'ACTIVE', 'user-006'),
('listing-007', 'Linear Algebra Textbook', 'Linear Algebra textbook for Math 133A. Good condition, some highlighting but all pages intact. Includes practice problems and solutions.', 39.99, 'Textbooks', 'Good', 'Engineering Building', 'ACTIVE', 'user-002'),
('listing-008', 'Statistics Study Guide', 'Comprehensive study guide for Statistics 95. Includes practice problems and solutions. Great for exam preparation!', 25.00, 'Textbooks', 'Good', 'Business Building', 'ACTIVE', 'user-003'),
('listing-009', 'Gaming Chair - Black', 'Comfortable gaming chair in excellent condition. Perfect for long study sessions or gaming. Adjustable height and lumbar support.', 120.00, 'Furniture', 'Like New', 'Student Union', 'ACTIVE', 'user-004'),
('listing-010', 'iPhone 12 - 128GB', 'iPhone 12 in good condition. Screen protector applied since day one. Comes with original box and charger. Battery health 87%.', 450.00, 'Electronics', 'Good', 'Engineering Building', 'ACTIVE', 'user-002'),
('listing-011', 'Physics Lab Manual', 'Physics lab manual for Phys 2A. All experiments completed but manual is in good condition. Great reference for future students.', 20.00, 'Textbooks', 'Good', 'Science Building', 'ACTIVE', 'user-006'),
('listing-012', 'Yoga Mat - Purple', 'High-quality yoga mat, barely used. Perfect for dorm room workouts or yoga classes. Easy to clean and store.', 25.00, 'Sports & Outdoors', 'Like New', 'Student Union', 'ACTIVE', 'user-007'),
('listing-013', 'Desk Lamp with USB Port', 'LED desk lamp with USB charging port. Perfect for studying. Adjustable brightness and color temperature. Great for dorm rooms!', 30.00, 'Electronics', 'Like New', 'Library', 'ACTIVE', 'user-001'),
('listing-014', 'Backpack - Hiking Style', 'Durable hiking backpack, perfect for campus life. Multiple compartments and laptop sleeve. Water resistant.', 45.00, 'Other', 'Good', 'Student Union', 'ACTIVE', 'user-005'),
('listing-015', 'Organic Chemistry Textbook', 'Organic Chemistry textbook for Chem 30A. Excellent condition, no writing inside. Includes study guide and practice problems.', 55.00, 'Textbooks', 'Like New', 'Science Building', 'ACTIVE', 'user-006');

-- Insert Dummy Listing Images
INSERT INTO listing_images (id, image_url, is_primary, display_order, listing_id) VALUES
('img-001', '/images/calculus-textbook.jpg', true, 1, 'listing-001'),
('img-002', '/images/macbook-pro.jpg', true, 1, 'listing-002'),
('img-003', '/images/study-desk.jpg', true, 1, 'listing-003'),
('img-004', '/images/nintendo-switch.jpg', true, 1, 'listing-004'),
('img-005', '/images/winter-jacket.jpg', true, 1, 'listing-005'),
('img-006', '/images/chemistry-goggles.jpg', true, 1, 'listing-006'),
('img-007', '/images/linear-algebra.jpg', true, 1, 'listing-007'),
('img-008', '/images/statistics-guide.jpg', true, 1, 'listing-008'),
('img-009', '/images/gaming-chair.jpg', true, 1, 'listing-009'),
('img-010', '/images/iphone-12.jpg', true, 1, 'listing-010'),
('img-011', '/images/physics-lab.jpg', true, 1, 'listing-011'),
('img-012', '/images/yoga-mat.jpg', true, 1, 'listing-012'),
('img-013', '/images/desk-lamp.jpg', true, 1, 'listing-013'),
('img-014', '/images/backpack.jpg', true, 1, 'listing-014'),
('img-015', '/images/organic-chemistry.jpg', true, 1, 'listing-015');

-- Insert Dummy Messages
INSERT INTO messages (id, content, sender_id, receiver_id, listing_id, created_at) VALUES
('msg-001', 'Hi! Is this textbook still available?', 'user-002', 'user-001', 'listing-001', '2024-01-15 10:30:00'),
('msg-002', 'Yes, it is! Are you interested in purchasing it?', 'user-001', 'user-002', 'listing-001', '2024-01-15 10:35:00'),
('msg-003', 'What condition is the MacBook in?', 'user-003', 'user-002', 'listing-002', '2024-01-14 15:20:00'),
('msg-004', 'It is in excellent condition. Minor scratches on the bottom but screen and keyboard are pristine.', 'user-002', 'user-003', 'listing-002', '2024-01-14 15:25:00'),
('msg-005', 'Is the Nintendo Switch still available?', 'user-005', 'user-004', 'listing-004', '2024-01-13 18:45:00'),
('msg-006', 'Yes! It comes with 3 games. Are you interested?', 'user-004', 'user-005', 'listing-004', '2024-01-13 18:50:00'),
('msg-007', 'What size is the winter jacket?', 'user-006', 'user-005', 'listing-005', '2024-01-12 14:15:00'),
('msg-008', 'It is size Medium. Perfect for San Jose winters!', 'user-005', 'user-006', 'listing-005', '2024-01-12 14:20:00'),
('msg-009', 'Are the chemistry goggles still in original packaging?', 'user-007', 'user-006', 'listing-006', '2024-01-11 11:30:00'),
('msg-010', 'Yes, they are brand new and still in original packaging.', 'user-006', 'user-007', 'listing-006', '2024-01-11 11:35:00');

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category);
CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_seller ON listings(seller_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_listing ON messages(listing_id);

-- Update timestamps
UPDATE users SET updated_at = CURRENT_TIMESTAMP;
UPDATE listings SET updated_at = CURRENT_TIMESTAMP;

-- Update Reports Table to Add Default Values for New Columns
-- Safely migrate the id column to BIGINT
DO $$
BEGIN
    -- Step 1: Create a temporary column with BIGINT type and auto-increment values
    ALTER TABLE reports ADD COLUMN temp_id BIGINT GENERATED ALWAYS AS IDENTITY;

    -- Step 2: Drop the old id column
    ALTER TABLE reports DROP COLUMN id;

    -- Step 3: Rename the temporary column to id
    ALTER TABLE reports RENAME COLUMN temp_id TO id;

    -- Step 4: Set the id column as the primary key
    ALTER TABLE reports ADD PRIMARY KEY (id);
END $$;

-- Add default values for new columns
ALTER TABLE reports ADD COLUMN IF NOT EXISTS listing_id BIGINT DEFAULT 0;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS reason VARCHAR(255) DEFAULT 'OTHER';
ALTER TABLE reports ADD COLUMN IF NOT EXISTS user_id BIGINT DEFAULT 0;

-- Create Settings Table for application-level system settings
CREATE TABLE IF NOT EXISTS settings (
    key VARCHAR(255) PRIMARY KEY,
    value JSONB,
    updated_by VARCHAR(100),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Audit table for settings changes
CREATE TABLE IF NOT EXISTS settings_audit (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    key_name VARCHAR(255),
    old_value JSONB,
    new_value JSONB,
    changed_by VARCHAR(100),
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    operation VARCHAR(20)
);
CREATE INDEX IF NOT EXISTS idx_settings_audit_key ON settings_audit(key_name);
