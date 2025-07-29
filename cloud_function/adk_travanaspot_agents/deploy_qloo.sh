#!/bin/bash

# TravanaSpot ADK Multi-Agent System with Qloo Cultural Intelligence
# Deployment script for the enhanced cloud function

echo "🚀 Deploying TravanaSpot ADK Agent with Qloo Cultural Intelligence..."

# Set environment variables
export FUNCTION_NAME="adk-travanaspot-agent-qloo-enhanced"
export RUNTIME="python311"
export REGION="us-central1"
export PROJECT_ID=$(gcloud config get-value project)

echo "📋 Deployment Configuration:"
echo "   Function Name: $FUNCTION_NAME"
echo "   Runtime: $RUNTIME"
echo "   Region: $REGION"
echo "   Project: $PROJECT_ID"

# Deploy the cloud function
echo "🔄 Deploying cloud function..."

gcloud functions deploy $FUNCTION_NAME \
    --runtime $RUNTIME \
    --trigger-http \
    --allow-unauthenticated \
    --source . \
    --entry-point travanaspot_adk_agent \
    --timeout 540s \
    --memory 1GB \
    --region $REGION \
    --set-env-vars GOOGLE_CLOUD_PROJECT=$PROJECT_ID \
    --set-env-vars QLOO_API_KEY=haXXiLqLnQR7q3STtE54Q6cjqIjnUiW41jUn8SZNdMo \
    --set-env-vars QLOO_BASE_URL=https://hackathon.api.qloo.com \
    --set-env-vars GOOGLE_GENAI_USE_VERTEXAI=true \
    --set-env-vars GEMINI_API_KEY=AIzaSyD3VOx_ekHUaGva23HBl5f5J0112kf7U6s \
    --set-env-vars BIGQUERY_DATASET=sample_airbnb \
    --set-env-vars BIGQUERY_TABLE=listingsAndReviews_flat \
    --set-env-vars GOOGLE_CLOUD_LOCATION=us-central1 \
    --set-env-vars LOG_EXECUTION_ID=true

# Check deployment status
if [ $? -eq 0 ]; then
    echo "✅ Deployment successful!"
    
    # Get the function URL
    FUNCTION_URL=$(gcloud functions describe $FUNCTION_NAME --region=$REGION --format="value(httpsTrigger.url)")
    echo "🌐 Function URL: $FUNCTION_URL"
    
    echo ""
    echo "🎯 Test the function with:"
    echo "curl -X POST $FUNCTION_URL \\"
    echo "  -H 'Content-Type: application/json' \\"
    echo "  -d '{\"message\": \"Find cheap places in Barcelona for 2 guests\", \"type\": \"search\"}'"
    
    echo ""
    echo "🎨 Qloo Cultural Intelligence Features:"
    echo "   • Cultural keyword extraction from user queries"
    echo "   • Taste profile analysis using Qloo's 3.7B+ lifestyle entities"
    echo "   • Cultural relevance scoring for listings"
    echo "   • Lifestyle matching and cultural affinities"
    echo "   • Enhanced recommendations based on cultural preferences"
    
else
    echo "❌ Deployment failed!"
    exit 1
fi 