import ical from 'node-ical';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Fix for ES modules __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Fixed path - use path.join for proper path resolution
const ICAL_FILE_PATH = path.join(__dirname, '..', 'public', 'ical', 'bookings.ics');

// Enhanced error handling for calendar fetching
export async function getCalendarEvents(url) {
  if (!url) {
    throw new Error('Calendar URL is required');
  }

  try {
    console.log('🔄 Fetching calendar from:', url);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Calendar-Integration/1.0',
        'Accept': 'text/calendar'
      }
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const icsData = await res.text();
    
    if (!icsData || icsData.trim().length === 0) {
      throw new Error('Empty calendar data received');
    }

    console.log('📊 Calendar data size:', icsData.length, 'characters');

    let parsed;
    try {
      parsed = ical.parseICS(icsData);
    } catch (parseError) {
      console.error('Parse error details:', parseError);
      throw new Error(`Failed to parse calendar data: ${parseError.message}`);
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid parsed calendar data');
    }

    const events = Object.values(parsed)
      .filter(e => {
        if (!e || e.type !== 'VEVENT') return false;
        if (!e.start || !e.end) return false;
        return true;
      })
      .map(e => {
        try {
          return {
            start: e.start instanceof Date ? e.start.toISOString() : e.start,
            end: e.end instanceof Date ? e.end.toISOString() : e.end,
            summary: e.summary || 'Booked',
            uid: e.uid || `event-${Date.now()}-${Math.random()}`,
            description: e.description || '',
            created: e.created || new Date().toISOString()
          };
        } catch (eventError) {
          console.warn('⚠️ Error processing event:', eventError);
          return null;
        }
      })
      .filter(event => event !== null);

    console.log(`✅ Successfully parsed ${events.length} events`);
    return events;

  } catch (error) {
    console.error('❌ Calendar fetch error:', error);
    
    if (error.name === 'AbortError') {
      throw new Error('Calendar request timed out');
    } else if (error.code === 'ENOTFOUND') {
      throw new Error('Calendar server not found - check URL');
    } else if (error.code === 'ECONNREFUSED') {
      throw new Error('Connection refused by calendar server');
    } else if (error.code === 'ETIMEDOUT') {
      throw new Error('Calendar request timed out');
    }
    
    throw error;
  }
}

// ✅ ENHANCED: Complete Booking.com calendar update function
export async function updateBookingCalendar(bookingData) {
  const { checkIn, checkOut, guestName, guestEmail, numberOfGuests } = bookingData;

  try {
    console.log('🔄 Updating Booking.com calendar...');
    console.log('📅 Booking details:', {
      checkIn: checkIn.toISOString().split('T')[0],
      checkOut: checkOut.toISOString().split('T')[0],
      guestName,
      numberOfGuests
    });
    
    // Choose integration method based on environment variables
    const integrationMethod = process.env.BOOKING_INTEGRATION_METHOD || 'simulate';
    
    let result;
    
    switch (integrationMethod) {
      case 'api':
        result = await updateViaBookingAPI(bookingData);
        break;
      case 'ical':
        result = await updateViaICalSync(bookingData);
        break;
      case 'webhook':
        result = await updateViaWebhook(bookingData);
        break;
      default:
        result = await simulateBookingUpdate(bookingData);
    }

    if (!result.success) {
      throw new Error(result.error || 'Failed to update booking calendar');
    }

    console.log('✅ Booking calendar updated successfully');
    
    return {
      success: true,
      bookingId: result.bookingId,
      method: integrationMethod,
      message: 'Calendar updated successfully',
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('❌ Booking calendar update failed:', error);
    
    return {
      success: false,
      error: error.message,
      code: error.code || 'BOOKING_UPDATE_ERROR',
      timestamp: new Date().toISOString()
    };
  }
}

// Method 1: Official Booking.com API Integration
async function updateViaBookingAPI(bookingData) {
  const { checkIn, checkOut, guestName, guestEmail, numberOfGuests } = bookingData;
  
  const BOOKING_API_URL = process.env.BOOKING_API_URL || 'https://api.booking.com/v1';
  const API_KEY = process.env.BOOKING_API_KEY;
  const PROPERTY_ID = process.env.BOOKING_PROPERTY_ID;
  
  if (!API_KEY || !PROPERTY_ID) {
    throw new Error('Booking.com API credentials not configured');
  }

  try {
    console.log('🔄 Using Booking.com Official API...');
    
    const response = await fetch(`${BOOKING_API_URL}/reservations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'X-Booking-Client-Id': process.env.BOOKING_CLIENT_ID
      },
      body: JSON.stringify({
        hotel_id: PROPERTY_ID,
        checkin: checkIn.toISOString().split('T')[0],
        checkout: checkOut.toISOString().split('T')[0],
        guest_name: guestName,
        guest_email: guestEmail,
        number_of_guests: numberOfGuests,
        room_type_id: process.env.BOOKING_ROOM_TYPE_ID || '1',
        rate_plan_id: process.env.BOOKING_RATE_PLAN_ID || '1',
        source: 'direct_website',
        status: 'confirmed'
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Booking API Error: ${errorData.message || response.statusText}`);
    }

    const result = await response.json();
    
    return {
      success: true,
      bookingId: result.reservation_id || `BK-API-${Date.now()}`,
      message: 'Booking created via official API'
    };

  } catch (error) {
    console.error('❌ Booking API Error:', error);
    throw new Error(`API Integration failed: ${error.message}`);
  }
}

// Method 2: iCal Synchronization (FIXED VERSION)
async function updateViaICalSync(bookingData) {
  const { checkIn, checkOut, guestName, numberOfGuests } = bookingData;

  try {
    console.log('🔄 Using iCal synchronization method...');
    console.log('📁 Target file path:', ICAL_FILE_PATH);

    // Ensure directory exists
    const outputDir = path.dirname(ICAL_FILE_PATH);
    if (!fs.existsSync(outputDir)) {
      console.log('📁 Creating directory:', outputDir);
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate unique UID for the event
    const uid = `booking-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Read existing calendar or create new one
    let existingEvents = [];
    if (fs.existsSync(ICAL_FILE_PATH)) {
      try {
        const existingData = fs.readFileSync(ICAL_FILE_PATH, 'utf8');
        console.log('📄 Reading existing calendar data...');
        const parsed = ical.parseICS(existingData);
        
        // Extract existing events
        existingEvents = Object.values(parsed)
          .filter(e => e && e.type === 'VEVENT')
          .map(e => ({
            uid: e.uid,
            start: e.start,
            end: e.end,
            summary: e.summary,
            description: e.description,
            created: e.created
          }));
          
        console.log(`📊 Found ${existingEvents.length} existing events`);
      } catch (parseError) {
        console.warn('⚠️ Could not parse existing calendar, creating new one:', parseError.message);
        existingEvents = [];
      }
    }

    // Create new event
    const newEvent = {
      uid: uid,
      start: new Date(checkIn),
      end: new Date(checkOut),
      summary: `Booking - ${guestName} (${numberOfGuests} guests)`,
      description: `Direct booking from website\\nGuest: ${guestName}\\nGuests: ${numberOfGuests}\\nCreated: ${new Date().toISOString()}`,
      created: new Date()
    };

    // Add new event to existing events
    existingEvents.push(newEvent);

    // Generate complete iCal content
    const icalContent = generateCompleteICalendar(existingEvents);

    // Write to file
    fs.writeFileSync(ICAL_FILE_PATH, icalContent, 'utf8');
    console.log(`📁 iCal file written successfully to ${ICAL_FILE_PATH}`);
    console.log(`📊 Total events in calendar: ${existingEvents.length}`);

    return {
      success: true,
      bookingId: `BK-ICAL-${Date.now()}`,
      message: 'Calendar synchronized successfully',
      eventUid: uid,
      filePath: ICAL_FILE_PATH
    };

  } catch (error) {
    console.error('❌ iCal sync error:', error);
    throw new Error(`iCal sync failed: ${error.message}`);
  }
}

// Method 3: Webhook notification to external system
async function updateViaWebhook(bookingData) {
  const WEBHOOK_URL = process.env.BOOKING_WEBHOOK_URL;
  
  if (!WEBHOOK_URL) {
    throw new Error('Webhook URL not configured');
  }

  try {
    console.log('🔄 Sending booking data via webhook...');
    
    const webhookPayload = {
      event_type: 'new_booking',
      booking_data: {
        check_in: bookingData.checkIn.toISOString(),
        check_out: bookingData.checkOut.toISOString(),
        guest_name: bookingData.guestName,
        guest_email: bookingData.guestEmail,
        number_of_guests: bookingData.numberOfGuests,
        created_at: new Date().toISOString(),
        source: 'direct_website'
      },
      property_id: process.env.BOOKING_PROPERTY_ID
    };

    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.WEBHOOK_SECRET}`,
      },
      body: JSON.stringify(webhookPayload)
    });

    if (!response.ok) {
      throw new Error(`Webhook failed: ${response.statusText}`);
    }

    const result = await response.json();
    
    return {
      success: true,
      bookingId: result.booking_id || `BK-WH-${Date.now()}`,
      message: 'Webhook notification sent successfully'
    };

  } catch (error) {
    throw new Error(`Webhook notification failed: ${error.message}`);
  }
}

// Method 4: Simulation for development/testing
async function simulateBookingUpdate(bookingData) {
  const { checkIn, checkOut, guestName, numberOfGuests } = bookingData;
  
  try {
    console.log('🔄 Simulating Booking.com calendar update...');
    console.log('📝 Booking details:', {
      guest: guestName,
      checkIn: checkIn.toISOString().split('T')[0],
      checkOut: checkOut.toISOString().split('T')[0],
      guests: numberOfGuests
    });
    
    // Simulate API processing time
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Simulate occasional failures for testing
    const shouldSimulateError = Math.random() < 0.05; // 5% chance of error
    
    if (shouldSimulateError) {
      const errors = [
        'Temporary server unavailable',
        'Rate limit exceeded',
        'Invalid property configuration',
        'Network timeout'
      ];
      throw new Error(errors[Math.floor(Math.random() * errors.length)]);
    }

    const bookingId = `BK-SIM-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    console.log('✅ Simulation completed successfully');
    console.log('🎫 Generated booking ID:', bookingId);
    
    return {
      success: true,
      bookingId: bookingId,
      message: 'Calendar update simulated successfully'
    };

  } catch (error) {
    return {
      success: false,
      error: error.message,
      code: 'SIMULATION_ERROR'
    };
  }
}

// FIXED: Helper function to generate complete iCal calendar
function generateCompleteICalendar(events) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Your App//Direct Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ];

  // Add each event
  events.forEach(event => {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${event.uid}`);
    lines.push(`DTSTART:${formatICalDate(event.start)}`);
    lines.push(`DTEND:${formatICalDate(event.end)}`);
    lines.push(`SUMMARY:${escapeICalText(event.summary)}`);
    lines.push(`DESCRIPTION:${escapeICalText(event.description)}`);
    lines.push(`CREATED:${formatICalDate(event.created)}`);
    lines.push(`LAST-MODIFIED:${formatICalDate(new Date())}`);
    lines.push('STATUS:CONFIRMED');
    lines.push('TRANSP:OPAQUE');
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  
  return lines.join('\r\n');
}

// Helper function to format dates for iCal
function formatICalDate(date) {
  if (!date) return formatICalDate(new Date());
  
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

// Helper function to escape iCal text
function escapeICalText(text) {
  if (!text) return '';
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '');
}

// DEPRECATED: Keep for backward compatibility but not used
function generateICalEvent(eventData) {
  const { start, end, summary, description, uid } = eventData;
  
  const formatDate = (date) => {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Your App//Direct Booking//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART:${formatDate(start)}`,
    `DTEND:${formatDate(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `CREATED:${formatDate(new Date())}`,
    `LAST-MODIFIED:${formatDate(new Date())}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}