import type { Architecture } from "./types";

const holdfast: Architecture = {
  summary:
    "The phone does the thinking. Maps, search, directions and the safety rules all run on it, so the server only passes facts along and can be out of reach.",
  zones: [
    { name: "Phone", along: [0, 1], across: [0, 2] },
    { name: "Server", along: [2, 3], across: [0, 2] },
    { name: "Outside", along: [4, 4], across: [0, 2], outside: true },
  ],
  parts: [
    { id: "maps", name: "Maps", note: "Work offline", along: 0, across: 0 },
    { id: "rules", name: "Safety rules", note: "Decide here", along: 0, across: 1, guard: "rule" },
    { id: "you", name: "Your report", note: "Saved first", along: 0, across: 2 },
    { id: "trips", name: "Trip sharing", note: "Asks first", along: 1, across: 0, guard: "person" },
    { id: "log", name: "Phone's log", note: "Every fact", along: 1, across: 1 },
    { id: "traffic", name: "Traffic", note: "In memory only", along: 2, across: 0 },
    { id: "relay", name: "Relay", note: "Go, checks all", along: 2, across: 1, guard: "code" },
    { id: "files", name: "Map files", note: "Any region", along: 3, across: 0 },
    { id: "store", name: "Shared log", note: "Only grows", along: 3, across: 1 },
    { id: "feeds", name: "Feed reader", note: "Official word", along: 3, across: 2, guard: "key" },
    { id: "others", name: "Other phones", note: "Same rules", along: 4, across: 1 },
    { id: "agencies", name: "Agencies", note: "USGS and more", along: 4, across: 2 },
  ],
  links: [
    { id: "you-log", from: "you", to: "log" },
    { id: "log-rules", from: "log", to: "rules" },
    { id: "maps-rules", from: "maps", to: "rules" },
    { id: "maps-trips", from: "maps", to: "trips" },
    { id: "log-relay", from: "log", to: "relay", gate: "code" },
    { id: "trips-traffic", from: "trips", to: "traffic", gate: "mask" },
    { id: "relay-store", from: "relay", to: "store" },
    { id: "store-others", from: "store", to: "others" },
    { id: "feeds-store", from: "feeds", to: "store" },
    { id: "agencies-feeds", from: "agencies", to: "feeds" },
    { id: "files-maps", from: "files", to: "maps", around: true },
  ],
  routes: [
    {
      id: "report",
      name: "Report a fire",
      steps: [
        { link: "you-log", carry: "Fire here", say: "Someone reports a fire. It's saved on their own phone first, so it survives a dead signal." },
        { link: "log-relay", carry: "What, where, when", say: "When there's a connection, the report goes to the server, which checks that it's complete and a sensible size." },
        { link: "relay-store", carry: "Added, never edited", say: "It joins a log that only grows. A report that arrives twice or late still counts once." },
        { link: "store-others", carry: "Unconfirmed fire", say: "Other phones pick it up. It stays marked as unconfirmed." },
        { link: "store-others", back: true, carry: "I see it too", say: "People nearby confirm it. Each vote is one more fact in the log." },
        { link: "relay-store", back: true, carry: "Two confirmations", say: "The votes travel back. The server passes them on without ruling on them." },
        { link: "log-relay", back: true, carry: "Two confirmations", say: "The phone keeps its own copy of every fact." },
        { link: "log-rules", carry: "Fire + votes", becomes: "Confirmed", say: "The phone decides, not the server. Every phone applies the same rules to the same facts and gets the same answer." },
      ],
    },
    {
      id: "refused",
      name: "Fake an official alert",
      steps: [
        { link: "you-log", carry: "“Official” earthquake", say: "Someone tampers with their app to send an earthquake that looks like it came from the official feed." },
        { link: "log-relay", carry: "“Official” earthquake", becomes: "Left out", refused: true, say: "It never reaches the log. Only the server's own feeds may speak as official, and an ordinary report that claims the word loses it." },
      ],
    },
    {
      id: "official",
      name: "An official alert",
      steps: [
        { link: "agencies-feeds", carry: "Magnitude 6.1", say: "The server collects earthquakes from the U.S. Geological Survey, so the agency never hears from anybody's phone." },
        { link: "feeds-store", carry: "Official", say: "The server's own feed marks it as official. Nothing sent from a phone can do that." },
        { link: "relay-store", back: true, carry: "Official earthquake", say: "It goes out with the next update." },
        { link: "log-relay", back: true, carry: "Official earthquake", say: "The phone saves it next to everything else it knows." },
        { link: "log-rules", carry: "Was it felt here?", say: "The phone works out if the shaking reached you. The server isn't asked." },
      ],
    },
    {
      id: "traffic",
      name: "Share a slow road",
      steps: [
        { link: "maps-trips", carry: "May we share this?", say: "The phone notices a slow stretch of road. It shares that only after you've said yes." },
        { link: "trips-traffic", carry: "This stretch is slow", say: "One stretch, one direction, how slow. No name, no time and no trip, and nothing about the first or last 500 metres." },
        { link: "trips-traffic", back: true, carry: "Slow roads in this area", say: "Once two people agree, the road is slow for everyone. Phones ask for a whole region, never for their route." },
        { link: "maps-trips", back: true, carry: "Slow road shown", say: "The map marks the road. The server forgets all of it within 15 minutes." },
      ],
    },
    {
      id: "offline",
      name: "Lose the signal",
      steps: [
        { link: "files-maps", carry: "Ottawa, 21 MB", say: "Before trouble comes, you download a city, a country or the whole planet." },
        { link: "maps-rules", carry: "Roads and places", say: "With no signal at all, search, directions and the way out still work. They never needed the server." },
      ],
    },
  ],
  protections: [
    { id: "decide", kind: "rule", name: "Your phone decides", at: ["rules", "log-rules"], detail: "The server never says what's confirmed. If it's down or can't be reached, the rules and the facts are still on the phone." },
    { id: "official", kind: "key", name: "“Official” is reserved", at: ["feeds", "feeds-store", "relay"], detail: "Only the server's own feeds can publish as official. Uploads posing as a feed are left out before they reach the log." },
    { id: "traffic", kind: "mask", name: "Nobody is followed", at: ["trips-traffic", "trips", "traffic"], detail: "You count as a different number on every stretch of road, so stretches can't be joined into a trip. It's held in memory, never on a disk." },
    { id: "intake", kind: "code", name: "Uploads are checked", at: ["log-relay", "relay"], detail: "Every upload is limited in size and number, and a report without a proper place or time is turned away." },
    { id: "local", kind: "lock", name: "Places stay with you", at: ["maps"], detail: "Saved places stay on the phone, and so does what you find on a downloaded map. Weather lookups send a position rounded to about 11 km." },
    { id: "complaints", kind: "person", name: "Warnings can't be silenced", at: ["store", "others"], detail: "A complaint goes to whoever runs the server and takes nothing off the map by itself, so a true warning can't be complained away." },
  ],
  limits:
    "Reports aren't tied to an account yet. Signed reports and a sign-in service are built but not switched on. Passing reports by Bluetooth and radio is planned.",
};

export default holdfast;
