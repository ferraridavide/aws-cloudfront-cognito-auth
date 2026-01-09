# CloudFront Authorization at Edge with Cognito

Lambda@Edge functions to protect Amazon CloudFront content using Amazon Cognito authentication.

## Overview

This project implements authentication for CloudFront distributions using Lambda@Edge and Cognito Hosted UI. It prevents unauthenticated users from downloading private web app source code (React, Angular, Vue) or any other protected content hosted on S3.

The solution uses **HTTP cookies** instead of headers, which makes authentication transparent to your web app—no code changes required. Lambda@Edge sets the cookies after sign-in and browsers automatically send them on subsequent requests.

## Architecture

- **check-auth**: Validates JWT tokens on viewer requests
- **parse-auth**: Handles OAuth callback from Cognito
- **refresh-auth**: Refreshes expired tokens
- **sign-out**: Handles user sign-out

## Prerequisites

- S3 bucket with web application
- CloudFront distribution
- Cognito User Pool with App Client and Hosted UI configured

## References

- [Authorization@Edge using cookies: Protect your Amazon CloudFront content from being downloaded by unauthenticated users](https://aws.amazon.com/blogs/networking-and-content-delivery/authorizationedge-using-cookies-protect-your-amazon-cloudfront-content-from-being-downloaded-by-unauthenticated-users/)
- [aws-samples/cloudfront-authorization-at-edge](https://github.com/aws-samples/cloudfront-authorization-at-edge)