#!/bin/bash

read -p "Enter the migration name: " migration_name

docker compose exec fastapi alembic revision --autogenerate -m "$migration_name"

read -p "Do you want to apply the migration? (y/n): " apply_migration

if [ "$apply_migration" == "y" ]; then
    docker compose exec fastapi alembic upgrade head
    echo "Migration applied successfully."
else
    echo "Migration was not applied."
fi