import requests
import json

# Test the API endpoints
base_url = "http://localhost:5000/api"

# Test registering a user
print("Testing user registration...")
try:
    response = requests.post(f"{base_url}/users", json={"alias": "TestUser"})
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
    user_data = response.json()
    user_id = user_data.get('id')
except Exception as e:
    print(f"Error: {e}")

# Test getting online users
print("\nTesting getting online users...")
try:
    response = requests.get(f"{base_url}/users")
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")

# Test creating a group chat (if we have user IDs)
if user_id:
    print("\nTesting creating a group chat...")
    try:
        response = requests.post(f"{base_url}/chats/group", json={
            "name": "Test Group",
            "userIds": [user_id]
        })
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.json()}")
        chat_data = response.json()
        chat_id = chat_data.get('id')
    except Exception as e:
        print(f"Error: {e}")

# Test sending a message (if we have user and chat IDs)
if user_id and 'chat_id' in locals():
    print("\nTesting sending a message...")
    try:
        response = requests.post(f"{base_url}/chats/messages", json={
            "chatId": chat_id,
            "userId": user_id,
            "content": "Hello, this is a test message!"
        })
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.json()}")
    except Exception as e:
        print(f"Error: {e}")

# Test getting chat messages (if we have a chat ID)
if 'chat_id' in locals():
    print("\nTesting getting chat messages...")
    try:
        response = requests.get(f"{base_url}/chats/messages/{chat_id}")
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.json()}")
    except Exception as e:
        print(f"Error: {e}")