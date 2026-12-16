#!/bin/bash

git pull

response=${1:-"n"}
if [ "$response" != "y" ]; then
    read -p "Do you want to docker-compose up aswell? (y/n): " response
fi

docker compose -f docker-compose.yml -f docker-compose.prod.yml build
echo "Build Successful."

if [ "$response" = "y" ]; then
    docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
    echo "Deploy successful."
else
    echo "Not deployed."
fi