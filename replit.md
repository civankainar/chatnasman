# Chat System Application

## Overview

This is a real-time web-based chat system that allows anonymous communication between users and administrators. The application features a React-based admin panel for managing conversations and a JavaScript widget that can be embedded into any website to provide chat functionality. The system supports real-time messaging with text, images, and audio, along with advanced features like payload execution, user management, and group chats.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **React Client**: Built with Vite and TypeScript, uses React Router (wouter) for navigation
- **UI Framework**: Shadcn/ui components with Radix UI primitives and Tailwind CSS for styling
- **State Management**: TanStack Query for server state management and caching
- **Real-time Communication**: Socket.IO client for WebSocket connections
- **Styling**: Dark theme with CSS custom properties, responsive design using Tailwind

### Backend Architecture
- **Express Server**: Node.js with Express framework handling HTTP requests and WebSocket connections
- **Socket.IO Integration**: Real-time bidirectional communication between clients and server
- **File Upload**: Multer middleware for handling file uploads (images, audio) with 10MB limit
- **Session Management**: User session tracking with unique UUIDs and socket mapping

### Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Schema Design**: 
  - Users table with online status tracking
  - Messages table supporting different message types (text, image, audio)
  - Groups table for group chat functionality
  - User settings table for preferences and configurations
- **Storage Options**: Configurable storage interface with in-memory fallback for development

### Authentication and Authorization
- **User Identification**: UUID-based user identification without traditional authentication
- **Admin Access**: Separate admin interface accessible via `/admin` route
- **Anonymous Users**: Guest users with auto-generated usernames
- **Session Persistence**: LocalStorage for client-side session management

### Key Features and Design Patterns
- **Widget Architecture**: Embeddable JavaScript widget that injects chat interface into any website
- **Real-time Events**: Comprehensive event system for typing indicators, user status, vibration effects
- **Payload System**: Admin capability to execute JavaScript code on client widgets using eval()
- **File Handling**: Support for image and audio message types with server-side file storage
- **Group Chat**: Multi-user chat rooms with member management
- **Responsive Design**: Mobile-first approach with adaptive layouts

## External Dependencies

### Core Runtime Dependencies
- **Socket.IO**: Real-time WebSocket communication between client and server
- **Drizzle ORM**: Type-safe PostgreSQL database interactions with migration support
- **@neondatabase/serverless**: PostgreSQL serverless driver for database connections
- **Express**: Web application framework for HTTP server and API routes
- **Multer**: File upload middleware for handling media attachments

### Frontend Libraries
- **React**: Component-based UI library with hooks and functional components
- **TanStack Query**: Server state management and caching for API requests
- **Radix UI**: Accessible component primitives for UI elements
- **Tailwind CSS**: Utility-first CSS framework for styling
- **React Hook Form**: Form state management and validation
- **Date-fns**: Date manipulation and formatting utilities

### Development Tools
- **Vite**: Fast build tool and development server with hot module replacement
- **TypeScript**: Static type checking for enhanced developer experience
- **ESBuild**: Fast JavaScript bundler for production builds
- **Drizzle Kit**: Database migration and schema management tools

### UI Component System
- **Shadcn/ui**: Pre-built component library based on Radix UI
- **Class Variance Authority**: Type-safe variant management for component styling
- **Clsx**: Conditional CSS class name utility
- **Tailwind Merge**: Utility for merging Tailwind CSS classes

### Database and Storage
- **PostgreSQL**: Primary database for persistent data storage
- **Connect-pg-simple**: PostgreSQL session store for Express sessions
- **File System**: Local file storage for uploaded media files