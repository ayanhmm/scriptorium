# link

The secret in the link that opens the app. It is kept between starts, so the same link, a bookmark and pages left open go on working. `api/`: what the rest asks (`SecretLink`). `service/`: how it is made and kept (`SecretLinkDao` holds the file). *Site Settings ▸ Storage ▸ Make a new link* changes it: the old one stops working at once.
