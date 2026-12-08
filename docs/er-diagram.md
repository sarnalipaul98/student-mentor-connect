
# MentorConnect - Database ER Design

## Database
PostgreSQL (Supabase)

## Tables

1. Profiles
   - id (Primary Key)
   - full_name
   - email
   - role
   - created_at

2. Sessions
   - id (Primary Key)
   - mentor_id (Foreign Key)
   - student_id (Foreign Key)
   - status
   - created_at

3. Messages
   - id (Primary Key)
   - session_id (Foreign Key)
   - sender_id (Foreign Key)
   - content
   - created_at

4. Code Documents
   - id (Primary Key)
   - session_id (Foreign Key)
   - code
   - language
   - updated_at

## Relationships

- One mentor can create multiple sessions.
- One student can join multiple sessions.
- One session can contain multiple messages.
- One user can send multiple messages.
- One session has one shared code document.

## Authentication
Supabase Auth manages user authentication.
Profiles reference the Supabase Auth user ID.
