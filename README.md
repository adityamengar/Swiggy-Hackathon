# Mess Mode + Gate Drops

A campus meal plan prototype for Swiggy Food for Thought 2.0. Students can book a meal when they skip the hostel mess and collect it during a shared delivery window at the campus gate.

[Open the interactive prototype](https://mess-mode-campus.plumdhole128.chatgpt.site/) · [Watch the walkthrough](https://mess-mode-campus.plumdhole128.chatgpt.site/#walkthrough)

![Aarav's Gate Drop walkthrough](art/cover.jpg)

## Try the student journey

1. Choose **Get meal plan**. Use the sample college email, select **Get demo code** and then **Use code**.
2. Activate the simulated ₹1,199 plan for 15 meals.
3. Ask **Meal Genie** for “Veg under ₹90, dinner by 8:30”. Pick a dish and confirm the Gate Drop.
4. Advance the delivery to Main Gate. Enter the student’s displayed pickup code in the rider view, confirm the handover and rate the meal.
5. Open **My Plan** to book several days. The planner skips meal windows you have already booked.

Use **Partner views** to see kitchen counts, rider batches and campus metrics. Open **MCP demo** to inspect the simulated tool calls. **Reset demo** clears this browser’s sample plan, ratings, saved dishes and bookings.

## Run locally

Open `index.html` in a modern browser. For a local server, run `python -m http.server 8000` in this folder and open [localhost](http://localhost:8000/). No build process, dependencies or API keys are required.

## Publish on GitHub Pages

Keep `index.html`, `style.css`, `icons.js`, `app.js`, `walkthrough.mp4` and the `art` folder together in the repository root. In **Settings → Pages**, select **Deploy from a branch**, choose the branch containing these files, select **/(root)** and save. Open the URL shown by GitHub after deployment. Append `#walkthrough` to open the video first.

## Scope

This is an independent student concept. The planner uses local matching rules and sample menus. Email verification, payments, restaurant availability, Swiggy Food MCP tools, delivery tracking and handover are simulated. No orders, messages or payments are sent. Demo state is stored in the current browser. DM Sans is distributed under the [SIL Open Font License](art/OFL.txt).
