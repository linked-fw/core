"""The terms of schema.org that the office uses."""

from linked import create_name_space

NAMESPACE = "https://schema.org/"
ns = create_name_space(NAMESPACE)

Person = ns("Person")
Country = ns("Country")

name = ns("name")
email = ns("email")
birthDate = ns("birthDate")
knows = ns("knows")
nationality = ns("nationality")
url = ns("url")
