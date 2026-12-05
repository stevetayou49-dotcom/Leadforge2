FROM nginx:1.27-alpine
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY . /usr/share/nginx/html
RUN rm -rf /usr/share/nginx/html/Dockerfile /usr/share/nginx/html/nginx /usr/share/nginx/html/README.txt
ENV PORT=8080
EXPOSE 8080
