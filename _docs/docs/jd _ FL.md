Robot Bartender Integration with Toast
Accepted
Bids

100

Average bid

$3,817 USD


Details

Proposals

Payments

Files

Tasklists
Project Details 
$3,000.00 – 5,000.00 USD

I'm seeking an experienced developer to integrate a robot bartender, Makr Shkr, with the Toast POS system. The robot mixes custom drinks and mocktails based on what's set up on its system.

Key Requirements:
- Seamless integration with Toast POS
- Robot bartender functionality to mix drinks

Detailed Workflow:
1. Provision Toast API Access:
- Access the Toast Developer Platform, requiring the Restaurant Management Suite (RMS) enabled on your Toast account.
- Generate a Client ID, API Secret, and retrieve your 32-character Location GUID.
- Enable the Orders Read and Kitchen Read API scopes.

2. Set Up Webhooks or Long Polling:
- Use an intermediary server (e.g., AWS Lambda function or local integration gateway server) to listen for actions on Toast.
- Configure a Toast Webhook for the ORDER_PAID or ORDER_SENT event.
- Alternatively, use the Toast Kitchen API to poll for new open tickets assigned to a specific "Robot Bar" prep station.

3. Map Toast Menu Items to Makr Shkr Recipe IDs:
- Translate purchased items into a language the robot understands.
- In Toast: Create a specific Menu Category for robotic drinks, assigning unique itemGUIDs for each drink (e.g., "Old Fashioned").
- In Makr Shkr: Program recipes into the robot's control software via recipe identifiers or dispensing sequence codes.
- Build a database look-up table in your script:
Example: Toast itemGUID: 98765 → Makr Shakr Recipe ID: COCKTAIL_04

4. Push to the Makr Shkr API:
- Intercept paid orders from Toast, extract matching recipe IDs, and send REST API payloads or WebSocket messages to the local Makr Shkr controller.

Ideal Skills and Experience:
- Experience with POS system integration (preferably with Toast)
- Familiarity with robotic systems and drink mixing automation
- Strong software development skills in creating middleware solutions
- Ability to work collaboratively with external vendors (Makr Shkr) for API access and support
Skills Required
Python
Mobile App Development
Cloud Computing
C++ Programming
Robotics
Software Development
Embedded Systems
Robotic Process Automation
Automation
API Development